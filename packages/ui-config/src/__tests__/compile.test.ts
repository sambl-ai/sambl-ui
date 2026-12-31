import { deepStrictEqual } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createDefaultTokenContract,
  createTokenValueResolver,
  type TokenLayerStyles,
} from '@sambl/token-contract';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  compileUiConfig,
  compileUiConfigArchive,
  compileUiConfigPlatforms,
  createUiConfigArchive,
  createUiConfigPlatformsArchive,
  emitDefaultTypegen,
} from '..';
import type { PandaSlotRecipe } from '../internal/recipes';
import { tokenVariable } from '../internal/token-css';

type Preset = {
  globalCss: Record<string, Record<string, unknown>>;
  theme: {
    extend: {
      slotRecipes: Record<string, PandaSlotRecipe>;
      tokens: Record<string, unknown>;
      semanticTokens: Record<string, unknown>;
    };
  };
};

const presetFrom = (result: ReturnType<typeof compileUiConfig>): Preset => {
  const source = result.files['sambl/preset.ts'];
  if (!source) throw new Error('Missing generated Panda preset');
  const start = source.indexOf('{');
  const end = source.lastIndexOf(' as const;');
  return JSON.parse(source.slice(start, end)) as Preset;
};

const recipeFrom = (result: ReturnType<typeof compileUiConfig>, name: string): PandaSlotRecipe => {
  const recipe = presetFrom(result).theme.extend.slotRecipes[name];
  if (!recipe) throw new Error(`Missing recipe ${name}`);
  return recipe;
};

describe('UI config compiler', () => {
  it('compiles canonical starter recipes, modes and finite props deterministically', () => {
    const contract = createDefaultTokenContract();
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(result.metadata.recipes.length).toBeGreaterThan(40);
    expect(result.files['sambl/preset.ts']).toContain('"className": "button"');
    expect(result.files['sambl/preset.ts']).toContain('data-sambl-root');
    expect(result.files['sambl/preset.ts']).toContain('data-theme');
    expect(result.files['sambl/preset.ts']).toContain(
      '"lineHeight": "var(--line-heights-semantic-',
    );
    expect(result.files['sambl/preset.ts']).toContain('"_modeThemeDark": "#202020"');
    expect(result.files['sambl/preset.ts']).toContain('"&[hidden]"');
    expect(result.files['sambl/preset.ts']).toContain('"pointerEvents": "none"');
    expect(recipeFrom(result, 'button').base.content?.boxSizing).toBe('border-box');
    expect(result.files['sambl/preset.ts']).toContain('"switchRecipe"');
    expect(JSON.stringify(recipeFrom(result, 'segment'))).toContain('data-state=\\"checked\\"');
    expect(JSON.stringify(recipeFrom(result, 'chip'))).toContain('data-state=\\"on\\"');
    expect(result.files['sambl/recipe-types.ts']).toContain('"700"');
    expect(result.files['sambl/recipe-types.ts']).not.toContain('export {};');
    expect(emitDefaultTypegen(result.metadata.recipes)).toContain(
      'interface DefaultRecipeVariants',
    );
    expect(compileUiConfig(contract).files).toEqual(result.files);

    const archive = createUiConfigArchive(result);
    deepStrictEqual(unzipSync(createUiConfigArchive(result)), unzipSync(archive));
    const zipped = unzipSync(archive);
    expect(zipped['sambl/preset.ts']).toBeUndefined();
    expect(zipped['contract.json']).toBeUndefined();
    expect(strFromU8(zipped['sambl/system.ts'] ?? new Uint8Array())).toContain(
      'createStaticRecipe',
    );
    expect(strFromU8(zipped['sambl.css'] ?? new Uint8Array())).toContain('.button__root');
  });

  it('custom variants change CSS and generated prop unions', () => {
    const result = compileUiConfig(createDefaultTokenContract(), {
      components: {
        button: {
          variants: {
            density: {
              compact: { root: { paddingInline: '4px' } },
              spacious: { root: { paddingInline: '12px' } },
            },
          },
          defaultVariants: { density: 'compact' },
        },
      },
    });
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(result.files['sambl/recipe-types.ts']).toContain('"density"?: "compact" | "spacious"');
    expect(result.files['sambl/preset.ts']).toContain('"paddingInline": "12px"');
  });

  it('maps contract properties into authored CSS custom properties', () => {
    const result = compileUiConfig(createDefaultTokenContract(), {
      components: { button: { propertyMap: { root: { 'min-size': '--sambl-probe-size' } } } },
    });
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(recipeFrom(result, 'button').variants.size?.['700']?.root?.['--sambl-probe-size']).toBe(
      'var(--sizes-core-size-700)',
    );
  });

  it('builds starter references after legacy size migration and extends expansion', () => {
    const source = createDefaultTokenContract();
    const largeButton = source.components.items.button.size['700'];
    if (!largeButton || 'type' in largeButton) throw new Error('Missing button size 700');
    delete largeButton.icon;
    largeButton.extends = { path: '{components.shared.base-component.size.700}' };
    source.components.items.popup.size = {
      root: { gap: { type: 'number', value: '{core.space.200}' } },
    };
    const before = JSON.stringify(source);

    const result = compileUiConfig(source);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(JSON.stringify(source)).toBe(before);

    const button = recipeFrom(result, 'button');
    const popup = recipeFrom(result, 'popup');
    const globals = presetFrom(result).globalCss[':where(:root, :host)'];
    expect(button.variants.size?.['700']?.root?.['--sambl-action-icon-size']).toBe(
      'var(--sizes-core-size-200)',
    );
    expect(globals?.['--sizes-components-items-button-size-700-icon-size']).toBe(
      'var(--sizes-core-size-200)',
    );
    expect(popup.base.root?.gap).toBe('var(--spacing-core-space-200)');
    expect(globals?.['--spacing-components-items-popup-size-base-root-gap']).toBe(
      'var(--spacing-core-space-200)',
    );
  });

  it('preserves per-tag Markdown spacing from legacy size branches', () => {
    const source = createDefaultTokenContract();
    const markdown = source.components.items.markdown;
    markdown.size = {
      h1: {
        root: {
          'padding-block-start': { type: 'number', value: '{core.space.650}' },
          'padding-block-end': { type: 'number', value: '{core.space.200}' },
        },
      },
      paragraph: {
        root: {
          'padding-block-start': { type: 'number', value: '{core.space.100}' },
          'padding-block-end': { type: 'number', value: '{core.space.100}' },
        },
      },
    };
    if (markdown.theme?.default) markdown.theme.default.variants = {};
    const before = JSON.stringify(source);

    const result = compileUiConfig(source);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(JSON.stringify(source)).toBe(before);
    const markdownRecipe = recipeFrom(result, 'markdown');
    expect(markdownRecipe.variants.tag?.h1?.root?.paddingBlockStart).toBe(
      'var(--spacing-core-space-650)',
    );
    expect(markdownRecipe.variants.tag?.paragraph?.root?.paddingBlockStart).toBe(
      'var(--spacing-core-space-100)',
    );
    expect(markdownRecipe.variants.tag?.paragraph?.root?.paddingBlockEnd).toBe(
      'var(--spacing-core-space-100)',
    );
  });

  it('preserves nested modes and rejects colliding Panda condition names', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette['ui-config-mode-test'] = {
      surface: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'modes',
          values: {
            light: {
              collection: 'size-class',
              valueType: 'color',
              values: { sm: '#FFFFFF', md: '#EEEEEE', lg: '#DDDDDD', xl: '#CCCCCC' },
            },
            dark: {
              collection: 'size-class',
              valueType: 'color',
              values: { sm: '#111111', md: '#222222', lg: '#333333', xl: '#444444' },
            },
          },
        },
      },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = presetFrom(result);
    const medium = preset.globalCss['@media (min-width: 600px)'] as Record<
      string,
      Record<string, unknown>
    >;
    expect(
      medium[':where([data-theme="dark"]):where(:not([data-platform], [data-platform] *))']?.[
        '--colors-core-palette-ui-config-mode-test-surface'
      ],
    ).toBe('#222222');

    contract.modeCollections['a-b'] = { modes: ['x', 'c'] };
    contract.modeCollections.a = { modes: ['x', 'b-c'] };
    const colliding = compileUiConfig(contract);
    expect(colliding.files).toEqual({});
    expect(colliding.diagnostics.some((issue) => issue.message.includes('collides'))).toBe(true);
  });

  it('keeps canonical variable paths and aliases live across recipes and modes', () => {
    const contract = createDefaultTokenContract();
    contract.semantic['size-link-probe'] = { type: 'number', value: '{core.size.100} * 2' };
    contract.semantic['color-link-probe'] = {
      type: 'color',
      value: { color: '{core.palette.neutral.100}', alpha: 0.24 },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = presetFrom(result);
    const extend = preset.theme.extend;
    const tokens = extend.tokens as {
      fontSizes: { core: { typography: { 'font-size': { '350': { value: string } } } } };
      sizes: { semantic: { 'size-link-probe': { value: string } } };
    };
    const semantic = extend.semanticTokens as {
      colors: {
        semantic: {
          'color-link-probe': { value: { base: string; _modeThemeDark: string } };
          colors: {
            background: { 'neutral-high': { value: { base: string; _modeThemeDark: string } } };
          };
        };
      };
    };
    expect(tokens.fontSizes.core.typography['font-size']['350'].value).toBe('18px');
    expect(tokens.sizes.semantic['size-link-probe'].value).toBe(
      'calc(var(--sizes-core-size-100) * 2)',
    );
    expect(semantic.colors.semantic.colors.background['neutral-high'].value).toEqual({
      base: 'var(--colors-core-palette-neutral-999)',
      _modeThemeDark: 'var(--colors-core-palette-neutral-500)',
    });
    expect(semantic.colors.semantic['color-link-probe'].value.base).toBe(
      'color-mix(in srgb, var(--colors-core-palette-neutral-100) 24%, transparent)',
    );
    expect(semantic.colors.semantic['color-link-probe'].value._modeThemeDark).toBe(
      'color-mix(in srgb, var(--colors-core-palette-neutral-100) 24%, transparent)',
    );
    const explicitLight = preset.globalCss[':where([data-theme="light"])'];
    expect(explicitLight?.['--colors-core-palette-neutral-100']).toBe('#F2F3F3');
    expect(explicitLight?.['--colors-semantic-colors-background-neutral-high']).toBe(
      'var(--colors-core-palette-neutral-999)',
    );
    const uniformBorder = Object.entries(preset.globalCss).find(
      ([selector, styles]) =>
        selector.includes('[data-theme="light"]') &&
        styles['--colors-components-items-button-theme-default-base-root-border-color'],
    );
    expect(
      uniformBorder?.[1]['--colors-components-items-button-theme-default-base-root-border-color'],
    ).toBe('var(--colors-semantic-colors-border-transparent)');
    expect(recipeFrom(result, 'button').base.root?.borderColor).toBe(
      'var(--colors-semantic-colors-border-transparent)',
    );
    expect(extend.semanticTokens.colors).toBeDefined();
  });

  it('emits combined modes as inherited CSS variables with responsive overrides', () => {
    const contract = createDefaultTokenContract();
    const result = compileUiConfig(contract);
    const preset = presetFrom(result);
    const variable = '--sizes-components-shared-main-layout-size-base-root-width';
    const firstModeWidth = createTokenValueResolver(contract)(
      'components.shared.main-layout.size.base.root.width',
      {},
    ).value;
    expect(preset.globalCss[':where(:root, :host)']?.[variable]).toBe(`${firstModeWidth}px`);
    expect(preset.globalCss[':where([data-platform="web"])']?.[variable]).toBeDefined();
    const medium = preset.globalCss['@media (min-width: 600px)'] as Record<
      string,
      Record<string, unknown>
    >;
    expect(
      medium[':where(:root, :host):where(:not([data-platform], [data-platform] *))']?.[variable],
    ).toBeDefined();
    expect(medium[':where([data-platform="web"])']?.[variable]).toBeDefined();
    expect(JSON.stringify(preset.theme.extend.tokens)).not.toContain('main-layout');
  });

  it('matches combined mode attributes on the same or nested ancestors', () => {
    const contract = createDefaultTokenContract();
    contract.semantic['cross-scope-color'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'modes',
        values: {
          light: {
            collection: 'platform',
            valueType: 'color',
            values: { apple: '#111111', android: '#222222', web: '#333333' },
          },
          dark: {
            collection: 'platform',
            valueType: 'color',
            values: { apple: '#444444', android: '#555555', web: '#666666' },
          },
        },
      },
    };
    const preset = presetFrom(compileUiConfig(contract));
    const variable = '--colors-semantic-cross-scope-color';
    expect(preset.globalCss[':where(:root, :host)']?.[variable]).toBe('#111111');
    const combined = Object.entries(preset.globalCss).find(
      ([selector, values]) =>
        selector.includes('data-theme="dark"') && values[variable] === '#666666',
    );
    expect(combined?.[0]).toContain(':where([data-theme="dark"]):where([data-platform="web"])');
    expect(combined?.[0]).toContain(':where([data-theme="dark"]) :where([data-platform="web"])');
    expect(combined?.[0]).toContain(':where([data-platform="web"]) :where([data-theme="dark"])');
  });

  it('declares every contract variable referenced by recipes and aliases', () => {
    const preset = presetFrom(compileUiConfig(createDefaultTokenContract()));
    const declared = new Set<string>();
    const collectTokens = (node: unknown, path: string[]): void => {
      if (typeof node !== 'object' || node === null || Array.isArray(node)) return;
      const record = node as Record<string, unknown>;
      if (Object.hasOwn(record, 'value')) {
        const [category, ...segments] = path;
        if (category) declared.add(tokenVariable(segments.join('.'), category).slice(4, -1));
        return;
      }
      for (const [key, value] of Object.entries(record)) collectTokens(value, [...path, key]);
    };
    collectTokens(preset.theme.extend.tokens, []);
    collectTokens(preset.theme.extend.semanticTokens, []);
    const collectGlobal = (node: unknown): void => {
      if (typeof node !== 'object' || node === null || Array.isArray(node)) return;
      for (const [key, value] of Object.entries(node)) {
        if (key.startsWith('--')) declared.add(key);
        else collectGlobal(value);
      }
    };
    collectGlobal(preset.globalCss);
    const refs = new Set<string>();
    const collectRefs = (node: unknown): void => {
      if (typeof node === 'string') {
        for (const match of node.matchAll(/var\((--[^)\s,]+)/g)) {
          const name = match[1];
          if (name && /(core|semantic|components)/.test(name)) refs.add(name);
        }
      } else if (typeof node === 'object' && node !== null) {
        for (const value of Object.values(node)) collectRefs(value);
      }
    };
    collectRefs(preset);
    expect(refs.size).toBeGreaterThan(650);
    expect(refs.size).toBeLessThan(1_000);
    expect([...refs].filter((name) => !declared.has(name))).toEqual([]);
  });

  it('rejects canonical paths that collapse to one CSS variable name', () => {
    const contract = createDefaultTokenContract();
    contract.semantic['foo-bar'] = { type: 'color', value: '#112233' };
    contract.semantic.foo = { bar: { type: 'color', value: '#445566' } };
    const result = compileUiConfig(contract);
    expect(result.files).toEqual({});
    expect(
      result.diagnostics.some(
        (issue) => issue.message.includes('CSS variable') && issue.message.includes('collides'),
      ),
    ).toBe(true);
  });

  it('materializes mode-valued timing, shadows and transforms as CSS', () => {
    const contract = createDefaultTokenContract();
    const size = contract.components.items.button.size['400'];
    if (!size || 'type' in size) throw new Error('Missing starter button size');
    const root = size.root as TokenLayerStyles | undefined;
    if (!root) throw new Error('Missing starter button size root');
    root['box-shadow'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'box-shadow',
        values: {
          light: {
            'offset-x': '{core.size.100}',
            'offset-y': '0px',
            'blur-radius': '4px',
            color: '#123456',
          },
          dark: { 'offset-x': '2px', 'offset-y': '0px', 'blur-radius': '8px', color: '#FFFFFF' },
        },
      },
    };
    root.transform = {
      type: 'transform',
      value: { rotate: '45deg', scale: 1.5, 'translate-x': '{core.size.100}' },
    };
    root.duration = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'timing',
        values: { light: 120, dark: 180 },
      },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = result.files['sambl/preset.ts'];
    expect(preset).toContain('var(--sizes-core-size-100) 0px 4px 0px #123456');
    expect(preset).toContain('rotate(45deg) scale(1.5) translateX(var(--sizes-core-size-100))');
    expect(preset).toContain(
      '"transitionDuration": "var(--durations-components-items-button-size-400-root-duration)"',
    );
    expect(
      presetFrom(result).globalCss[':where([data-theme="dark"])']?.[
        '--durations-components-items-button-size-400-root-duration'
      ],
    ).toBe('180ms');
  });

  it('preserves size, base, variant and state precedence', () => {
    const contract = createDefaultTokenContract();
    const button = contract.components.items.button;
    const size = button.size['400'];
    if (!size || 'type' in size) throw new Error('Missing starter button size');
    const sizeRoot = size.root as TokenLayerStyles | undefined;
    const theme = button.theme?.default;
    if (!sizeRoot || !theme) throw new Error('Missing starter button theme');
    sizeRoot['border-color'] = { type: 'color', value: '#111111' };
    theme.base.root ??= {};
    theme.base.root['border-color'] = { type: 'color', value: '#222222' };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const recipe = recipeFrom(result, 'button');
    expect(recipe.variants.size?.['400']?.root?.borderColor).toBe(
      'var(--colors-components-items-button-theme-default-base-root-border-color)',
    );
    expect(recipe.base.root?.borderColor).toBe(
      'var(--colors-components-items-button-theme-default-base-root-border-color)',
    );
    const hover =
      '&:hover:not(:disabled):not([data-disabled]), &[data-hover]:not(:disabled):not([data-disabled])';
    expect(recipe.base.root?.[hover]).toBeUndefined();
    expect(
      recipe.compoundVariants.some(
        (rule) => Object.keys(rule).length === 1 && hover in (rule.css.root ?? {}),
      ),
    ).toBe(true);
    expect(JSON.stringify(recipe.compoundVariants)).toContain(
      '[data-sambl-root=\\"button\\"]:hover',
    );
    expect(JSON.stringify(recipe.compoundVariants)).not.toContain(
      ':where([data-sambl-root=\\"button\\"]:hover)',
    );
  });

  it('places unconditional and single-axis states after size and theme variants', () => {
    const contract = createDefaultTokenContract();
    const button = contract.components.items.button;
    button.states ??= {};
    button.states['variant=primary|interaction=focus'] = {
      root: { 'border-color': { type: 'color', value: '#FF0000' } },
    };
    const recipe = recipeFrom(compileUiConfig(contract), 'button');
    const focus = '&:focus-visible, &[data-focus-visible]';
    const hover =
      '&:hover:not(:disabled):not([data-disabled]), &[data-hover]:not(:disabled):not([data-disabled])';
    const unconditional = recipe.compoundVariants.find(
      ({ css, ...when }) => Object.keys(when).length === 0 && hover in (css.root ?? {}),
    );
    const singleAxis = recipe.compoundVariants.find(
      ({ css, ...when }) =>
        when.variant === 'primary' && Object.keys(when).length === 1 && focus in (css.root ?? {}),
    );
    expect(unconditional).toBeDefined();
    expect(singleAxis?.css.root?.[focus]).toEqual({
      borderColor: String.raw`var(--colors-components-items-button-states-variant\=primary\|interaction\=focus-root-border-color)`,
    });
    expect(recipe.base.root?.[focus]).toBeUndefined();
    expect(recipe.variants.variant?.primary?.root?.[focus]).toBeUndefined();
  });

  it('rejects invalid contracts before archiving', () => {
    const contract = createDefaultTokenContract();
    contract.components.items.button.size['400'] = {
      root: { width: { type: 'number', value: '{core.size.missing}' } },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.some((issue) => issue.severity === 'error')).toBe(true);
    expect(result.files).toEqual({});
    expect(() => createUiConfigArchive(result)).toThrow();
  });

  it('CLI writes the same content and archive as the browser API', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sambl-ui-config-test-'));
    const contract = createDefaultTokenContract();
    const result = compileUiConfig(contract);
    const input = join(directory, 'contract.json');
    const output = join(directory, 'out');
    const zip = join(directory, 'out.zip');
    await writeFile(input, JSON.stringify(contract));
    const cli = new URL('../../dist/cli.js', import.meta.url).pathname;
    execFileSync(process.execPath, [cli, '--contract', input, '--out', output, '--zip', zip]);
    expect(await readFile(join(output, 'sambl/preset.ts'), 'utf8')).toBe(
      result.files['sambl/preset.ts'],
    );
    deepStrictEqual(
      unzipSync(new Uint8Array(await readFile(zip))),
      unzipSync(compileUiConfigArchive(contract)),
    );
  }, 15000);

  it('CLI ZIP-only output validates each platform without requiring a mixed-platform build', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'sambl-ui-config-platforms-'));
    const contract = createDefaultTokenContract();
    const config = { modeSelectors: { platform: { web: '&:hover' } } };
    const results = compileUiConfigPlatforms(contract, config);
    expect(
      compileUiConfig(contract, config).diagnostics.some((issue) => issue.severity === 'error'),
    ).toBe(true);
    expect(
      Object.values(results).every((result) =>
        result.diagnostics.every((issue) => issue.severity !== 'error'),
      ),
    ).toBe(true);
    const input = join(directory, 'contract.json');
    const configPath = join(directory, 'config.json');
    const zip = join(directory, 'platforms.zip');
    await writeFile(input, JSON.stringify(contract));
    await writeFile(configPath, JSON.stringify(config));
    const cli = new URL('../../dist/cli.js', import.meta.url).pathname;
    execFileSync(process.execPath, [
      cli,
      '--contract',
      input,
      '--config',
      configPath,
      '--zip',
      zip,
    ]);
    deepStrictEqual(
      unzipSync(new Uint8Array(await readFile(zip))),
      unzipSync(createUiConfigPlatformsArchive(results)),
    );
  }, 15000);
});
