import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig, type UiConfig } from '..';
import { migrateLegacyUiConfig } from '../internal/legacy-config';

describe('legacy Semantic Text compiler configuration', () => {
  it('migrates the old contract and custom config to variant while preserving styles and typography', () => {
    const contract = createDefaultTokenContract();
    const semanticText = contract.components.items['semantic-text'];
    if (!semanticText?.dimensions?.variant) throw new Error('Missing Semantic Text variant');
    semanticText.dimensions.style = semanticText.dimensions.variant;
    delete semanticText.dimensions.variant;
    semanticText.dimensionOrder = ['style'];
    for (const theme of Object.values(semanticText.theme ?? {}))
      if (theme.variants)
        theme.variants = Object.fromEntries(
          Object.entries(theme.variants).map(([selector, value]) => [
            selector.replace(/^variant=/, 'style='),
            value,
          ]),
        );
    const config: UiConfig = {
      components: {
        'semantic-text': {
          typographyAxis: 'style',
          typography: { text: { custom: 'semantic.typography.compact.300.accent' } },
          variants: { style: { custom: { text: { color: 'rebeccapurple' } } } },
          defaultVariants: { style: 'custom' },
        },
      },
    };
    const result = compileUiConfig(contract, config, { platform: 'web' });
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const recipe = createUiRuntimeConfig(result).recipeDefinitions['semantic-text'];
    expect(recipe.variantKeys).toContain('variant');
    expect(recipe.variantKeys).not.toContain('style');
    expect(recipe.variantMap.variant).toContain('custom');
    expect(recipe.css.defaults.variant).toBe('custom');
    expect(recipe.css.variants.variant.custom.root).toContain('color:rebeccapurple');
    expect(recipe.css.variants.variant.custom.root).toContain(
      'font-size:var(--font-sizes-semantic-typography-compact-300-accent-font-size)',
    );
    expect(config.components?.['semantic-text'].typographyAxis).toBe('style');
  });

  it('preserves nonoverlapping values and leaves unrelated component style axes alone', () => {
    const config: UiConfig = {
      components: {
        'semantic-text': {
          variants: {
            style: { legacy: { text: { color: 'red' } } },
            variant: { current: { text: { color: 'blue' } } },
          },
        },
        custom: { typographyAxis: 'style', defaultVariants: { style: 'own' } },
      },
    };
    const migrated = migrateLegacyUiConfig(config);
    expect(migrated.diagnostics).toEqual([]);
    expect(migrated.config.components?.['semantic-text'].variants).toEqual({
      variant: {
        legacy: { root: { color: 'red' } },
        current: { root: { color: 'blue' } },
      },
    });
    expect(migrated.config.components?.custom).toBe(config.components?.custom);
  });

  it('preserves explicit root styles when flattening old text overrides on the variant axis', () => {
    const config: UiConfig = {
      components: {
        'semantic-text': {
          base: { text: { color: 'red', fontWeight: 500 }, root: { color: 'blue' } },
          typography: { text: { caption: 'caption', body: 'body' }, root: { body: 'modern' } },
        },
      },
    };
    const migrated = migrateLegacyUiConfig(config);
    expect(migrated.config.components?.['semantic-text']).toEqual({
      base: { root: { color: 'blue', fontWeight: 500 } },
      typography: { root: { caption: 'caption', body: 'modern' } },
    });
    expect(config.components?.['semantic-text'].base?.text).toEqual({
      color: 'red',
      fontWeight: 500,
    });
  });

  it('merges nested styles in the base and variants without changing the input', () => {
    const styles = {
      text: { md: { fontSize: '12px', color: 'gray' } },
      root: { md: { color: 'red' } },
    };
    const config: UiConfig = {
      components: { 'semantic-text': { base: styles, variants: { variant: { caption: styles } } } },
    };
    const migrated = migrateLegacyUiConfig(config).config.components?.['semantic-text'];
    const expected = { root: { md: { fontSize: '12px', color: 'red' } } };
    expect(migrated?.base).toEqual(expected);
    expect(migrated?.variants?.variant.caption).toEqual(expected);
    expect(styles.text.md.color).toBe('gray');
  });

  it('rejects conflicting old and new authored settings with explicit config paths', () => {
    const result = compileUiConfig(createDefaultTokenContract(), {
      components: {
        'semantic-text': {
          variants: {
            style: { custom: { text: { color: 'red' } } },
            variant: { custom: { text: { color: 'blue' } } },
          },
          defaultVariants: { style: 'old', variant: 'new' },
        },
      },
    });
    expect(result.files).toEqual({});
    expect(result.diagnostics.map(({ path }) => path)).toEqual([
      'config.components.semantic-text.variants.variant.custom',
      'config.components.semantic-text.defaultVariants.variant',
    ]);
  });
});
