import { createDefaultTokenContract } from '@sambl/token-contract';
import { beforeAll, describe, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig, type UiConfigCompilation } from '../..';
import { selectRuntimeConfig } from '../select-runtime';

function variableDefinitions(css: string) {
  const values = new Map<string, string[]>();
  const globals = css.split('@layer recipes.slots')[0] ?? '';
  for (const [declaration, name] of globals.matchAll(/(--[\w-]+):[^;]+;/g)) {
    values.set(name, [...(values.get(name) ?? []), declaration]);
  }
  return values;
}

describe('build-time runtime selection', () => {
  let result: UiConfigCompilation;
  beforeAll(() => {
    result = compileUiConfig(createDefaultTokenContract(), {}, { platform: 'web' });
  });

  it('keeps every Button variant, compound and variable definition across modes without unrelated recipes or lookups', () => {
    const full = createUiRuntimeConfig(result);
    const original = JSON.stringify(full);
    const selected = selectRuntimeConfig(result, { recipes: ['button', 'button'] });
    expect(selected.platform).toEqual(full.platform);
    expect(selected.conditions).toEqual(full.conditions);
    expect(selected.recipeDefinitions).toEqual({ button: full.recipeDefinitions.button });
    expect(selected.styleTokens).toEqual({});
    expect(selected.typography).toEqual({});
    expect(selected.typographyValues).toEqual({});
    expect(selected.css).toContain('.button__root--size_');
    expect(selected.css).toContain('.button__root--compound_');
    expect(selected.css).not.toContain('.chip__');
    expect(selected.css).not.toContain('-components-items-chip-');
    expect(selected.css).not.toContain('.sambl-type-');
    expect(selected.css).not.toContain('@keyframes');
    const all = variableDefinitions(full.css);
    const kept = variableDefinitions(selected.css);
    const referenced = new Set(
      [...selected.css.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]),
    );
    expect(kept.size).toBeGreaterThan(0);
    for (const variable of referenced) {
      if (all.has(variable)) expect(kept.get(variable), variable).toEqual(all.get(variable));
    }
    expect([...kept.keys()].filter((name) => !referenced.has(name))).toEqual([]);
    expect(JSON.stringify(selected).length).toBeLessThan(original.length / 5);
    expect(JSON.stringify(full)).toEqual(original);
  });

  it('retains only selected token aliases and traces both light and dark targets', () => {
    const full = createUiRuntimeConfig(result);
    const primary = 'colors.content.neutral-primary';
    const config = selectRuntimeConfig(result, {
      recipes: [],
      tokens: [
        'colors:{semantic.colors.content.neutral-primary}',
        'core.palette.absinthe.500',
        'spacing:100',
        '{core.space.25}',
      ],
    });
    expect(config.styleTokens).toEqual({
      colors: {
        [primary]: full.styleTokens.colors[primary],
        'palette.absinthe.500': full.styleTokens.colors['palette.absinthe.500'],
      },
      spacing: {
        '100': full.styleTokens.spacing['100'],
        'core.space.25': full.styleTokens.spacing['core.space.25'],
      },
    });
    expect(config.css).toContain('--spacing-core-space-100:4px;');
    expect(config.css).toContain('--spacing-core-space-25:1px;');
    expect(config.css).toContain('--colors-core-palette-absinthe-500:');
    expect(config.css).toContain('--colors-core-palette-neutral-0:');
    expect(config.css).toContain('--colors-core-palette-neutral-900:');
    expect(config.css).toContain(
      '--colors-semantic-colors-content-neutral-primary:var(--colors-core-palette-neutral-900)',
    );
    expect(config.css).toMatch(
      /data-theme="dark"[^{}]*\{[^{}]*--colors-semantic-colors-content-neutral-primary:var\(--colors-core-palette-neutral-0\)/,
    );
    expect(config.css).not.toContain('--spacing-core-space-50:');
    expect(config.css).not.toContain('@layer recipes.slots');
    expect(config.recipeDefinitions).toEqual({});
  });

  it('includes each category for unqualified aliases', () => {
    const config = selectRuntimeConfig(result, { recipes: [], tokens: ['100'] });
    expect(config.styleTokens.spacing).toEqual({ '100': 'var(--spacing-core-space-100)' });
    expect(config.styleTokens.radii).toEqual({ '100': 'var(--radii-core-radius-100)' });
  });

  it('keeps the selected typography class, responsive values and indirect core dependencies', () => {
    const full = createUiRuntimeConfig(result);
    const key = 'semantic.paragraph-m.default';
    const config = selectRuntimeConfig(result, {
      recipes: [],
      presets: [key, `semantic.typography.${key}`],
    });
    expect(config.typography).toEqual({ [key]: full.typography[key] });
    expect(config.typographyValues).toEqual({ [key]: full.typographyValues[key] });
    expect(config.css).toContain('.sambl-type-semantic-paragraph-m-default{');
    expect(config.css).not.toContain('.sambl-type-text-300-default{');
    expect(config.css).not.toContain('-typography-display-');
    expect(config.css).toContain('@media (min-width:');
    expect(config.css).toContain('--font-sizes-core-typography-font-size-300:16px');
    expect(config.css).toContain('--font-sizes-core-typography-font-size-350:18px');
    expect(config.styleTokens).toEqual({});
  });

  it('keeps selected keyframes and preserves recipe ordering and shared recipe keys', () => {
    const recipes = ['shared-field-shell', 'switch', 'loader'];
    const config = selectRuntimeConfig(result, { recipes });
    expect(config.css).toContain('@keyframes samblSpin');
    expect(config.css).not.toContain('@keyframes samblSkeletonPulse');
    expect(config.css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(config.css).toContain('.switch__');
    expect(config.css).toContain('.shared-field-shell__');
    expect(config).toEqual(selectRuntimeConfig(result, { recipes: [...recipes].reverse() }));
  });

  it('keeps responsive custom recipe styles and fallback dependencies across platforms', () => {
    const combined = compileUiConfig(createDefaultTokenContract(), {
      components: {
        panel: {
          base: { root: { _md: { width: 'var(--external, var(--spacing-core-space-900))' } } },
        },
      },
    });
    const config = selectRuntimeConfig(combined, { recipes: ['panel'] });
    expect(config.platform).toBeUndefined();
    expect(config.conditions).toEqual(createUiRuntimeConfig(combined).conditions);
    expect(config.css).toContain(':where([data-platform="apple"]) .panel__root');
    expect(config.css).toContain('@media (min-width: 600px)');
    expect(config.css).toContain('@media (min-width: 768px)');
    expect(config.css).toContain('--spacing-core-space-900:80px');
    expect(config.css).not.toContain('--spacing-core-space-100:');
  });

  it('identifies unknown names and rejects invalid compilations', () => {
    expect(() => selectRuntimeConfig(result, { recipes: ['toString'] })).toThrow(
      'Unknown recipe "toString"',
    );
    expect(() => selectRuntimeConfig(result, { recipes: [], tokens: ['colors:missing'] })).toThrow(
      'Unknown style token "colors:missing"',
    );
    expect(() => selectRuntimeConfig(result, { recipes: [], presets: ['missing'] })).toThrow(
      'Unknown typography preset "missing"',
    );
    const invalid = compileUiConfig(createDefaultTokenContract(), {}, { platform: 'missing' });
    expect(() => selectRuntimeConfig(invalid, { recipes: [] })).toThrow('compilation errors');
    expect(() =>
      selectRuntimeConfig({ ...result, runtimeConfig: undefined }, { recipes: [] }),
    ).toThrow('no runtime configuration');
  });
});
