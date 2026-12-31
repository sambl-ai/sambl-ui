import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig } from '..';
import { compileRecipeCss, RECIPE_SELECTOR_PLACEHOLDER } from '../internal/recipe-css';
import type { PandaSlotRecipe } from '../internal/recipes';

const recipe = (partial: Partial<PandaSlotRecipe>): PandaSlotRecipe => ({
  className: 'example',
  slots: ['root'],
  base: {},
  variants: {},
  defaultVariants: {},
  compoundVariants: [],
  ...partial,
});

describe('native recipe CSS templates', () => {
  const selector = RECIPE_SELECTOR_PLACEHOLDER;
  it('keeps declaration order, nested selector specificity, and media conditions', () => {
    const result = compileRecipeCss(
      recipe({
        base: {
          root: {
            paddingInline: 12,
            opacity: 0.8,
            '&:hover, &[data-hover]': { color: 'red' },
            color: 'blue',
            _modeSizeClassMd: { paddingInline: 20 },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          },
        },
        variants: {
          size: { large: { root: { width: 100, zIndex: 2 } } },
        },
        defaultVariants: { size: 'large' },
        compoundVariants: [{ size: 'large', emphasis: 'high', css: { root: { fontWeight: 700 } } }],
      }),
      { modeSizeClassMd: '@media (min-width: 600px)' },
    );
    expect(result.defaults).toEqual({ size: 'large' });
    expect(result.base.root).toBe(
      `${selector}{padding-inline:12px;opacity:0.8;}` +
        `${selector}:hover, ${selector}[data-hover]{color:red;}` +
        `${selector}{color:blue;}` +
        `@media (min-width: 600px){${selector}{padding-inline:20px;}}` +
        `@media (prefers-reduced-motion: reduce){${selector}{animation:none;}}`,
    );
    expect(result.variants.size?.large?.root).toBe(`${selector}{width:100px;z-index:2;}`);
    expect(result.compounds).toEqual([
      {
        when: { size: 'large', emphasis: 'high' },
        css: { root: `${selector}{font-weight:700;}` },
      },
    ]);
    expect(result.diagnostics).toEqual([]);
  });

  it('expands selector lists and platform-aware condition branches', () => {
    const result = compileRecipeCss(
      recipe({
        base: {
          root: {
            _modeViewportWide: {
              '&:focus-visible, &[data-focus-visible]': { outlineWidth: 2 },
            },
            ':where([data-theme="dark"]) &': { color: 'white' },
          },
        },
      }),
      {
        modeViewportWide: [
          { query: '@media (min-width: 700px)', selector: '&:where(:not([data-platform]))' },
          {
            query: '@media (min-width: 900px)',
            selector: ':where([data-platform="apple"])&, :where([data-platform="apple"]) &',
          },
        ],
      },
    );
    expect(result.base.root).toContain(
      `@media (min-width: 700px){${selector}:where(:not([data-platform])):focus-visible, ${selector}:where(:not([data-platform]))[data-focus-visible]{outline-width:2px;}}`,
    );
    expect(result.base.root).toContain(
      `@media (min-width: 900px){:where([data-platform="apple"])${selector}:focus-visible, :where([data-platform="apple"])${selector}[data-focus-visible], :where([data-platform="apple"]) ${selector}:focus-visible, :where([data-platform="apple"]) ${selector}[data-focus-visible]{outline-width:2px;}}`,
    );
    expect(result.base.root).toContain(`:where([data-theme="dark"]) ${selector}{color:white;}`);
    expect(result.diagnostics).toEqual([]);
  });

  it('reports unsupported values and conditions without emitting malformed CSS', () => {
    const result = compileRecipeCss(
      recipe({ base: { root: { display: true, _unknown: { color: 'red' }, fontSize: 14 } } }),
    );
    expect(result.base.root).toBe(`${selector}{font-size:14px;}`);
    expect(result.diagnostics).toEqual([
      'example.base.root.display: unsupported CSS value',
      'example.base.root._unknown: unknown CSS condition',
    ]);
  });

  it('preserves ampersands in authored declaration values', () => {
    const result = compileRecipeCss(
      recipe({
        base: {
          root: {
            backgroundImage: 'url("/asset.svg?left=1&right=2")',
            _before: { content: '"&"' },
          },
        },
      }),
    );
    expect(result.base.root).toBe(
      `${selector}{background-image:url("/asset.svg?left=1&right=2");}` +
        `${selector}::before{content:"&";}`,
    );
  });

  it('supports every property and selector form in the generated starter recipes', () => {
    const source = compileUiConfig(createDefaultTokenContract()).files['sambl/preset.ts'];
    if (!source) throw new Error('Missing compiled preset');
    const preset = JSON.parse(
      source.slice(source.indexOf('{'), source.lastIndexOf(' as const;')),
    ) as {
      conditions: { extend: Record<string, string> };
      theme: { extend: { slotRecipes: Record<string, PandaSlotRecipe> } };
    };
    const recipes = Object.values(preset.theme.extend.slotRecipes);
    expect(recipes.length).toBeGreaterThan(60);
    const results = recipes.map((item) => compileRecipeCss(item, preset.conditions.extend));
    expect(results.flatMap((item) => item.diagnostics)).toEqual([]);
    expect(
      results.some((item) => Object.values(item.base).some((css) => css.includes('@media'))),
    ).toBe(true);
  });
});
