import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from '../../components/button';
import { defaultSystem } from '../../generated/system';
import { responsiveRanges } from '../responsive-ranges';
import { recipeCss, resolveRecipe } from '../responsive-recipes';
import { SamblProvider } from '../sambl-provider';
import type { SamblSystem } from '../system.types';

const system: SamblSystem = {
  recipes: defaultSystem.recipes,
  conditions: {
    md: [{ query: '@media (min-width: 600px)' }],
    maxSm: [{ query: '@media (max-width: 599px)' }],
    xl: [{ query: '@media (min-width: 1200px)' }],
  },
};
const buttonRecipe = defaultSystem.recipes.button;

describe('responsive recipe CSS', () => {
  it('keeps max-only expiry, fractional gaps and exact min boundaries disjoint', () => {
    const ranges = responsiveRanges(['maxSm', 'md'], system.conditions);
    expect(ranges.find(({ query }) => query === '@media (width: 599px)')?.active).toEqual([
      'maxSm',
    ]);
    expect(ranges.find(({ query }) => query === '@media (width: 600px)')?.active).toEqual(['md']);
    expect(
      ranges.some(
        ({ query }) => query.includes('width > 599px') && query.includes('width < 600px'),
      ),
    ).toBe(true);
  });
  it('combines common breakpoints with scoped overrides and excludes scopes from fallback', () => {
    const apple = ':where([data-platform="apple"]) &';
    const conditions = {
      md: [{ query: '@media (min-width: 600px)' }],
      appleLg: [{ query: '@media (min-width: 900px)', selector: apple }],
    };
    const ranges = responsiveRanges(['md', 'appleLg'], conditions);
    expect(
      ranges.find(
        ({ selector, query }) =>
          selector === apple && query === '@media (width > 600px) and (width < 900px)',
      )?.active,
    ).toEqual(['md']);
    expect(
      ranges.find(({ selector, query }) => selector === apple && query === '@media (width: 900px)')
        ?.active,
    ).toEqual(['md', 'appleLg']);
    const fallback = ranges.filter(({ selector }) => selector?.includes('&:not(:is('));
    expect(fallback.length).toBeGreaterThan(0);
    expect(fallback.every(({ selector }) => selector?.includes(apple))).toBe(true);
    expect(fallback.find(({ query }) => query === '@media (width: 600px)')?.active).toEqual(['md']);

    const scopedOnly = responsiveRanges(['appleLg'], conditions);
    expect(scopedOnly).toContainEqual({
      query: '@media all',
      selector: `&:not(:is(${apple}))`,
      active: [],
    });
  });
  it('resolves compound variants and all slots without retaining old Panda variant classes', () => {
    const slots = resolveRecipe(
      buttonRecipe,
      {
        size: { base: '300', md: '500' },
        variant: { base: 'secondary', md: 'primary' },
        intent: 'brand',
      },
      system,
    );
    expect(slots.root).toContain('button__root sambl-recipe-');
    expect(slots.root).not.toContain('--size_');
    expect(slots[recipeCss]).toContain('min-height:');
    expect(slots[recipeCss]).toContain('background-color:var(--colors-core-palette-brand-400)');
    expect(slots[recipeCss]).toContain(
      'background-color:var(--colors-semantic-colors-overlay-brand)',
    );
    expect(slots[recipeCss]).toContain('@media (width: 600px)');
    expect(slots.content).toContain('sambl-recipe-');
  });
  it('ships working media CSS in SSR HTML and supports grouped variant props', () => {
    const html = renderToString(
      <SamblProvider system={system}>
        <Button.Root size="300" md={{ size: '500', variant: 'primary' }}>
          <Button.Label>Save</Button.Label>
        </Button.Root>
      </SamblProvider>,
    );
    expect(html).toContain('@media (width: 600px)');
    expect(html).not.toContain('md=');
    expect(html).toContain('Save');
  });
  it('rejects unsupported manual conditions instead of silently losing styles', () => {
    expect(() => responsiveRanges(['missing'], system.conditions)).toThrow('Unknown responsive');
    expect(() =>
      responsiveRanges(['portrait'], { portrait: [{ query: '@media (orientation: portrait)' }] }),
    ).toThrow('contract width');
  });
  it('isolates different provider recipes and declares CSS layer order before SSR styles', () => {
    const first = Object.assign(() => ({}), {
      variantKeys: ['size'],
      css: {
        className: 'custom',
        defaults: {},
        base: { root: '__SAMBL_RECIPE_SELECTOR__{color:red}' },
        variants: {},
        compounds: [],
      },
    });
    const second = Object.assign(() => ({}), {
      variantKeys: ['size'],
      css: { ...first.css, base: { root: '__SAMBL_RECIPE_SELECTOR__{color:blue}' } },
    });
    const withUnusedOption = Object.assign(() => ({}), {
      variantKeys: ['size'],
      css: {
        ...first.css,
        variants: { size: { unused: { root: '__SAMBL_RECIPE_SELECTOR__{color:green}' } } },
      },
    });
    const values = { size: { md: '500' } };
    const red = resolveRecipe(first, values, system);
    const blue = resolveRecipe(second, values, system);
    expect(red.root).not.toBe(blue.root);
    expect(resolveRecipe(withUnusedOption, values, system)).toEqual(red);
    expect(red[recipeCss]).toMatch(/^@layer reset, base, tokens, recipes, utilities;/);
  });

  it('replaces only selector markers, preserving ampersands in CSS values', () => {
    const custom = Object.assign(() => ({}), {
      variantKeys: ['size'],
      css: {
        className: 'custom',
        defaults: {},
        base: {
          root:
            '__SAMBL_RECIPE_SELECTOR__{background-image:url("/asset.svg?left=1&right=2");}' +
            '__SAMBL_RECIPE_SELECTOR__::before{content:"&";}',
        },
        variants: {},
        compounds: [],
      },
    });
    const slots = resolveRecipe(custom, { size: { md: 'large' } }, system);
    expect(slots[recipeCss]).toContain('url("/asset.svg?left=1&right=2")');
    expect(slots[recipeCss]).toContain('content:"&";');
    expect(slots[recipeCss]).not.toContain('__SAMBL_RECIPE_SELECTOR__');
    expect(slots[recipeCss]).toContain(':is(.sambl-recipe-');
  });

  it('does not leak declarations missing from the selected responsive variant', () => {
    const custom = Object.assign(() => ({}), {
      variantKeys: ['variant'],
      css: {
        className: 'custom',
        defaults: { variant: 'primary' },
        base: { root: '__SAMBL_RECIPE_SELECTOR__{padding:4px;}' },
        variants: {
          variant: {
            primary: { root: '__SAMBL_RECIPE_SELECTOR__{background:red;}' },
            tertiary: { root: '__SAMBL_RECIPE_SELECTOR__{opacity:0.8;}' },
          },
        },
        compounds: [],
      },
    });
    const slots = resolveRecipe(custom, { variant: { md: 'tertiary' } }, system);
    const css = slots[recipeCss] ?? '';
    const at600 = css.indexOf('@media (width: 600px)');
    const above600 = css.indexOf('@media (width > 600px)', at600);
    expect(css.slice(0, at600)).toContain('background:red;');
    expect(css.slice(at600, above600)).toContain('padding:4px;');
    expect(css.slice(at600, above600)).toContain('opacity:0.8;');
    expect(css.slice(at600, above600)).not.toContain('background:red;');
  });

  it('shares CSS across adjacent width intervals with the same resolved styles', () => {
    const custom = Object.assign(() => ({}), {
      variantKeys: ['size'],
      css: {
        className: 'compact',
        defaults: { size: 'small' },
        base: { root: '__SAMBL_RECIPE_SELECTOR__{display:block;}' },
        variants: {
          size: {
            small: { root: '__SAMBL_RECIPE_SELECTOR__{color:red;}' },
            large: { root: '__SAMBL_RECIPE_SELECTOR__{color:blue;}' },
          },
        },
        compounds: [],
      },
    });
    const css = resolveRecipe(custom, { size: { base: 'small', md: 'large' } }, system)[recipeCss];
    expect(css).toContain('@media (width < 600px)');
    expect(css).toContain('@media (width: 600px), (width > 600px)');
    expect(css?.match(/color:blue/g)).toHaveLength(1);
    expect(css?.match(/color:red/g)).toHaveLength(1);
  });

  it('rejects responsive values when the compiler emitted only static slot metadata', () => {
    const compact = Object.assign(() => ({ root: 'compact__root' }), {
      variantKeys: ['size'],
      css: {
        className: 'compact',
        defaults: { size: '400' },
        staticSlots: ['root'],
        base: {},
        variants: {},
        compounds: [],
      },
    });
    expect(() => resolveRecipe(compact, { size: { md: '600' } }, system)).toThrow(
      'generated for static values',
    );
  });
});
