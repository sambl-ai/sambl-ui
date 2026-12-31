import { createDefaultTokenContract, type TokenContractV1 } from '@sambl/token-contract';
import { strFromU8, unzipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  compileUiConfig,
  compileUiConfigPlatforms,
  createUiConfigPlatformsArchive,
  createUiRuntimeConfig,
  platformModuleName,
  type UiConfigPlatformCompilations,
} from '..';
import { selectPlatform } from '../internal/platform-selection';

function contractWithPlatforms(): TokenContractV1 {
  const starter = createDefaultTokenContract();
  // Rename the actual axis and modes rather than adding a second special-case "platform".
  const contract = JSON.parse(
    JSON.stringify(starter)
      .replaceAll('"collection":"platform"', '"collection":"device"')
      .replaceAll('"apple"', '"native"')
      .replaceAll('"android"', '"kiosk"')
      .replaceAll('"web"', '"browser"'),
  ) as TokenContractV1;
  contract.modeCollections.device = {
    ...contract.modeCollections.platform,
    role: 'platform',
  };
  delete contract.modeCollections.platform;
  contract.semantic['platform-probe'] = {
    type: 'modes',
    value: {
      collection: 'theme',
      valueType: 'modes',
      values: {
        light: {
          collection: 'device',
          valueType: 'number',
          values: { native: 811, kiosk: 822, browser: 833 },
        },
        dark: {
          collection: 'device',
          valueType: 'number',
          values: { native: 911, kiosk: 922, browser: 933 },
        },
      },
    },
  };
  return contract;
}

describe('independent platform configurations', () => {
  const contract = contractWithPlatforms();
  let results: UiConfigPlatformCompilations;
  beforeAll(() => {
    results = compileUiConfigPlatforms(contract, {
      components: { button: { base: { root: { _md: { minWidth: '37px' } } } } },
    });
  });

  it('uses the selected collection and keeps only the requested platform, including nested modes', () => {
    expect(Object.keys(results)).toEqual(['native', 'kiosk', 'browser']);
    const result = results.browser;
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const config = createUiRuntimeConfig(result);
    expect(config.platform).toEqual({ collection: 'device', mode: 'browser' });
    expect(config.css).not.toContain('data-device');
    expect(config.css).not.toContain('data-platform');
    expect(config.css).not.toContain('811px');
    expect(config.css).not.toContain('822px');
    expect(config.css).toContain('833px');
    expect(config.css).toContain('933px');
    expect(config.css).toContain('data-theme="dark"');
    expect(config.conditions.md).toEqual([{ query: '@media (min-width: 600px)' }]);
    expect(config.conditions.maxMd).toEqual([{ query: '@media (max-width: 799px)' }]);
    expect(config.css).toContain('@media (min-width: 600px)');
    expect(config.css).not.toContain('@media (min-width: 768px)');
    expect(config.css).toContain('.button__root{min-width:37px;}');
    expect(config.recipeDefinitions.button.variantKeys).toContain('size');
    expect(result.files['sambl/config.ts']).not.toContain("from '@sambl/ui");
    expect(JSON.stringify(config)).not.toContain('"native"');
    expect(JSON.stringify(config)).not.toContain('"kiosk"');
    expect(createUiRuntimeConfig(results.native).conditions.md).toEqual([
      { query: '@media (min-width: 768px)' },
    ]);
  });

  it('preserves the source contract and reports unsupported selections', () => {
    expect(contract.modeCollections.device.modes).toEqual(['native', 'kiosk', 'browser']);
    const selected = selectPlatform(contract, {}, 'browser').contract;
    expect(selected.modeCollections.device.modes).toEqual(['browser']);
    const media = selected.modeCollections['size-class'].media;
    expect(media?.breakpoints.md).toEqual({ minWidth: 600, maxWidth: 799 });
    expect(JSON.stringify(selected)).not.toContain('"native"');
    const invalid = compileUiConfig(contract, {}, { platform: 'missing' });
    expect(invalid.files).toEqual({});
    expect(invalid.diagnostics).toEqual([
      expect.objectContaining({
        severity: 'error',
        message: 'Unknown platform mode device.missing',
      }),
    ]);
    expect(() => createUiRuntimeConfig(invalid)).toThrow('compilation errors');
  });

  it('puts base tokens before theme overrides so a dark document root keeps dark values', () => {
    for (const result of Object.values(results)) {
      const { css } = createUiRuntimeConfig(result);
      const rules = [
        ...css.matchAll(
          /(:where\(:root, :host\)|:where\(\[data-theme="(?:light|dark)"\]\))\{([^{}]*)\}/g,
        ),
      ];
      const lastValue = (property: string, theme?: string) =>
        rules
          .filter(
            ([, selector]) =>
              selector === ':where(:root, :host)' || selector === `:where([data-theme="${theme}"])`,
          )
          .flatMap(([, , declarations]) =>
            (declarations ?? '')
              .split(';')
              .filter((declaration) => declaration.startsWith(`${property}:`))
              .map((declaration) => declaration.slice(property.length + 1)),
          )
          .at(-1);
      expect(lastValue('--colors-core-palette-neutral-100')).toBe('#F2F3F3');
      expect(lastValue('--colors-core-palette-neutral-100', 'light')).toBe('#F2F3F3');
      expect(lastValue('--colors-core-palette-neutral-100', 'dark')).toBe('#202020');
      expect(lastValue('--colors-semantic-colors-content-neutral-primary', 'dark')).toBe(
        'var(--colors-core-palette-neutral-0)',
      );
      expect(lastValue('--colors-semantic-colors-content-neutral-primary', 'light')).toBe(
        'var(--colors-core-palette-neutral-900)',
      );
    }
  });

  it('ships independent configurations and instructions with optional source documents once', () => {
    const files = unzipSync(createUiConfigPlatformsArchive(results));
    const fixed = unzipSync(createUiConfigPlatformsArchive(results, { stylesheet: 'external' }));
    const manifest = JSON.parse(strFromU8(files['platforms.json']));
    expect(manifest.browser).toBe('./platforms/browser/config');
    for (const mode of ['native', 'kiosk', 'browser']) {
      const config = strFromU8(files[`platforms/${mode}/config.ts`]);
      expect(config).toContain("import type {} from './recipe-types';");
      expect(config).toContain("import type {} from './style-types';");
      expect(files[`platforms/${mode}/config.ts`]).toBeDefined();
      expect(files[`platforms/${mode}/recipe-css.ts`]).toBeDefined();
      expect(files[`platforms/${mode}/style-system.ts`]).toBeDefined();
      expect(files[`platforms/${mode}/system.ts`]).toBeUndefined();
      expect(fixed[`platforms/${mode}/config.ts`]).toBeUndefined();
      expect(fixed[`platforms/${mode}/system.ts`]).toBeDefined();
      expect(fixed[`platforms/${mode}/recipes.ts`]).toBeDefined();
      expect(strFromU8(fixed[`platforms/${mode}/sambl.css`])).toBe(
        results[mode]?.runtimeConfig?.css,
      );
    }
    expect(Object.keys(files).filter((path) => path.startsWith('source/'))).toEqual([]);
    const readme = strFromU8(files['README.md']);
    expect(readme).toContain('SamblProvider config={config}');
    expect(readme).not.toContain('import type {} from');
    expect(readme).toContain('resetCss={false}');
    expect(readme).not.toContain("import './sambl.css'");
    const sources = unzipSync(createUiConfigPlatformsArchive(results, { includeSources: true }));
    expect(Object.keys(sources).filter((path) => path.endsWith('contract.json'))).toEqual([
      'source/contract.json',
    ]);
    expect(JSON.parse(strFromU8(sources['source/contract.json']))).toEqual(contract);
  });

  it('adds a portable reference document once without changing runtime files', () => {
    const reference = { kind: 'sambl-ui-code-reference', schemaVersion: 1 };
    const files = unzipSync(
      createUiConfigPlatformsArchive(results, {
        includeSources: true,
        additionalSources: { 'ui-code-reference.json': JSON.stringify(reference) },
      }),
    );
    expect(JSON.parse(strFromU8(files['source/ui-code-reference.json']))).toEqual(reference);
    expect(Object.keys(files).filter((path) => path.endsWith('ui-code-reference.json'))).toEqual([
      'source/ui-code-reference.json',
    ]);
    expect(files['platforms/browser/ui-code-reference.json']).toBeUndefined();
    expect(() =>
      createUiConfigPlatformsArchive(results, {
        additionalSources: { '../escape.json': '{}' },
      }),
    ).toThrow('Invalid additional source name');
    expect(() =>
      createUiConfigPlatformsArchive(results, {
        includeSources: true,
        additionalSources: { 'contract.json': '{}' },
      }),
    ).toThrow('Duplicate archive source');
  });

  it('keeps unsafe authored mode names inside encoded archive directories', () => {
    const files = unzipSync(
      createUiConfigPlatformsArchive({ '../custom/platform': results.browser }),
    );
    const manifest = JSON.parse(strFromU8(files['platforms.json']));
    expect(manifest['../custom/platform']).toBe(
      `./platforms/${platformModuleName('../custom/platform')}/config`,
    );
    expect(Object.keys(files).some((path) => path.split('/').includes('..'))).toBe(false);
    expect(platformModuleName('../custom/platform')).not.toContain('%');
    expect(platformModuleName('mode-2e2e')).not.toBe(platformModuleName('..'));
    expect(platformModuleName('cli')).not.toBe('cli');
    expect(platformModuleName('vite')).not.toBe('vite');
    expect(platformModuleName('next')).not.toBe('next');
  });

  it('keeps a platform named __proto__ in the archive manifest', () => {
    const unusualMode = '__proto__';
    const files = unzipSync(
      createUiConfigPlatformsArchive(Object.fromEntries([[unusualMode, results.browser]])),
    );
    const manifest = JSON.parse(strFromU8(files['platforms.json'])) as Record<string, string>;
    const directory = platformModuleName(unusualMode);
    expect(Object.hasOwn(manifest, unusualMode)).toBe(true);
    expect(manifest[unusualMode]).toBe(`./platforms/${directory}/config`);
    expect(files[`platforms/${directory}/config.ts`]).toBeDefined();
  });
});
