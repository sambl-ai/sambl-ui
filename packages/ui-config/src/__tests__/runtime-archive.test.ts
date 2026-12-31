import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import { createDefaultTokenContract, createTokenValueResolver } from '@sambl/token-contract';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, createUiConfigArchive } from '..';
import {
  compileStyleTokens,
  compileTypographyPresets,
  emitStyleSystem,
} from '../internal/style-system';

describe('portable runtime configuration', () => {
  it('reconstructs every token alias without sending repeated CSS variable strings', () => {
    const contract = createDefaultTokenContract();
    const tokens = compileStyleTokens(contract);
    const presets = compileTypographyPresets(contract, createTokenValueResolver(contract), {});
    presets.classes.custom = 'authored-class';
    presets.values.custom = { fontSize: '12px' };
    tokens.spacing['custom alias'] = 'var(--custom-spacing)';
    const source = emitStyleSystem(tokens, {}, presets.classes, presets.values);
    const javascript = stripTypeScriptTypes(
      source.replace('export const styleSystem', 'const styleSystem'),
    );
    const result: unknown = runInNewContext(`${javascript}\nstyleSystem`);
    expect(result).toEqual({
      styleTokens: tokens,
      conditions: {},
      typography: presets.classes,
      typographyValues: presets.values,
    });
    expect(source.length).toBeLessThan(JSON.stringify(tokens).length / 3);
  });

  it('ships native CSS, matching runtime and types without build-only artifacts', () => {
    const contract = createDefaultTokenContract();
    const result = compileUiConfig(contract, {
      components: {
        button: {
          base: { root: { _md: { width: '37px' } } },
          variants: { density: { compact: { root: { paddingInline: '7px' } } } },
        },
      },
    });
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const files = unzipSync(createUiConfigArchive(result));
    const css = strFromU8(files['sambl.css'] ?? new Uint8Array());
    expect(css).toContain('.button__root--density_compact{padding-inline:7px;}');
    expect(css.includes(':where([data-platform="apple"]) .button__root{width:37px;}')).toBe(true);
    const darkRules = [...css.matchAll(/:where\(\[data-theme="dark"\]\)\{([^{}]*)\}/g)]
      .map((match) => match[1])
      .join(';');
    expect(
      darkRules.includes(
        '--colors-semantic-colors-background-neutral-high:var(--colors-core-palette-neutral-500)',
      ),
    ).toBe(true);
    expect(css.includes(':where([data-theme="dark"]) :where(:root')).toBe(false);
    expect(css).toContain('@media (min-width: 600px)');
    expect(css).toContain('@keyframes samblSpin');
    expect(strFromU8(files['sambl/system.ts'] ?? new Uint8Array())).toContain('createStaticRecipe');
    expect(strFromU8(files['sambl/recipe-types.ts'] ?? new Uint8Array())).toContain(
      '"density"?: "compact"',
    );
    const generatedConfig = strFromU8(files['sambl/config.ts'] ?? new Uint8Array());
    expect(generatedConfig).toContain("import type {} from './recipe-types';");
    expect(generatedConfig).toContain("import type {} from './style-types';");
    expect(files['contract.json']).toBeUndefined();
    expect(files['config.json']).toBeUndefined();
    expect(files['sambl/default-style-types.ts']).toBeUndefined();
    expect(files['panda.config.ts']).toBeUndefined();
    expect(files['sambl/preset.ts']).toBeUndefined();
    expect(files['postcss.config.cjs']).toBeUndefined();
    const readme = strFromU8(files['README.md'] ?? new Uint8Array());
    expect(readme).toContain('SamblProvider config={config}');
    expect(readme).not.toContain("import type {} from './sambl/");
    expect(readme).not.toContain('@sambl/ui/styles/reset.css');
    const sourceFiles = unzipSync(createUiConfigArchive(result, { includeSources: true }));
    expect(JSON.parse(strFromU8(sourceFiles['source/contract.json'] ?? new Uint8Array()))).toEqual(
      contract,
    );
    expect(createUiConfigArchive(result).length).toBeLessThan(160_000);
  });
});
