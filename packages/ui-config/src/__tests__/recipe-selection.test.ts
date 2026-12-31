import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig, type UiRecipeSite } from '..';
import { runtimeUsage } from '../internal/runtime-usage';

const compiled = compileUiConfig(createDefaultTokenContract(), {}, { platform: 'web' });
const complete = createUiRuntimeConfig(compiled);
const primary = { size: '700', variant: 'primary', intent: 'brand' };
const secondary = { size: '400', variant: 'secondary', intent: 'neutral' };
const site = (props: UiRecipeSite['props']): UiRecipeSite => ({
  component: 'Button',
  part: 'Root',
  props,
});

describe('per-site recipe selection', () => {
  it('retains only observed combinations, state rules and the matching loader dependencies', () => {
    const full = JSON.stringify(complete);
    const config = createUiRuntimeConfig(compiled, {
      components: [],
      recipes: { Button: { include: [primary, secondary] } },
    });
    const { button, loader } = config.recipeDefinitions;
    const when = button.css.compounds.map((item) => item.when);
    expect(when).toHaveLength(11);
    expect(when).toContainEqual({ intent: 'brand', variant: 'primary' });
    expect(when).toContainEqual({ intent: 'neutral', variant: 'secondary' });
    expect(when).not.toContainEqual({ intent: 'brand', variant: 'secondary' });
    expect(when).not.toContainEqual({ intent: 'neutral', variant: 'primary' });
    expect(loader.css.compounds.map((item) => item.when)).toEqual([
      { tone: 'brand', variant: 'on-tone' },
      { tone: 'neutral', variant: 'tone' },
    ]);
    expect(button.css.staticSlots).toContain('focus-ring');
    expect(button.variantMap).toEqual(complete.recipeDefinitions.button.variantMap);
    expect(JSON.stringify(config)).not.toContain('__SAMBL_RECIPE_SELECTOR__');
    expect(config.css).toContain('.button__root--size_400');
    expect(config.css).toContain('.button__root--size_700');
    expect(config.css).not.toContain('.button__root--size_600');
    expect(config.css).not.toContain('--spacing-components-shared-control-contained-size-600');
    for (const rule of [
      ':focus-visible',
      ':hover',
      ':active',
      ':disabled',
      'data-theme="dark"',
      '@keyframes samblSpin',
    ])
      expect(config.css).toContain(rule);
    expect(JSON.stringify(complete)).toBe(full);
  });

  it('unions explicit extras without narrowing unknown values or dropping responsive templates', () => {
    const config = createUiRuntimeConfig(compiled, {
      components: ['Button'],
      recipes: { Button: { include: [secondary] } },
      sites: [site({ intent: null, variant: ['primary'], size: ['700'] })],
    });
    const { button, loader } = config.recipeDefinitions;
    expect(Object.keys(button.css.variants.size)).toEqual(['400', '700']);
    expect(button.css.compounds.map((item) => item.when)).toContainEqual({
      intent: 'negative',
      variant: 'primary',
    });
    expect(button.css.compounds.map((item) => item.when)).not.toContainEqual({
      intent: 'negative',
      variant: 'secondary',
    });
    expect(button.css.staticSlots).toBeUndefined();
    expect(loader.css.staticSlots).toBeUndefined();
    const extra = runtimeUsage(
      { components: ['Button'] },
      { components: ['Button'], sites: [site({})] },
    );
    expect(createUiRuntimeConfig(compiled, extra).recipeDefinitions.button).toEqual(
      complete.recipeDefinitions.button,
    );
  });

  it('selects dependencies recursively across themes and allows all Core names explicitly', () => {
    const config = createUiRuntimeConfig(compiled, { components: ['Button'], sites: [site({})] });
    const variables = (css: string) =>
      new Set([...css.matchAll(/(--[^\s:;{}]+):/g)].map((match) => match[1]));
    const kept = variables(config.css);
    const original = variables(complete.css);
    for (const [, name] of config.css.matchAll(/var\(\s*(--(?:\\.|[^\s,)\\])+)/g)) {
      if (original.has(name)) expect(kept.has(name), name).toBe(true);
    }
    expect(kept.size).toBeLessThan(
      variables(createUiRuntimeConfig(compiled, { components: ['Button'] }).css).size,
    );
    const dynamic = createUiRuntimeConfig(compiled, {
      components: [],
      tokens: ['*'],
      presets: ['*'],
    });
    expect(dynamic.styleTokens).toEqual(complete.styleTokens);
    expect(dynamic.typography).toEqual(complete.typography);
    expect(dynamic.css).not.toContain('.button__root');
  });

  it('reports invalid explicit options at build time', () => {
    const invalid = (value: Record<string, string>) =>
      createUiRuntimeConfig(compiled, {
        components: [],
        recipes: { Button: { include: [value] } },
      });
    expect(() => invalid({ size: 'oversized' })).toThrow('size=oversized');
    expect(() => invalid({ flavor: 'bold' })).toThrow('flavor=bold');
  });
});

it('uses project-defined defaults, dimensions, compound styles, and full type unions', () => {
  const contract = createDefaultTokenContract();
  contract.components.items['project-panel'] = {
    dimensions: { density: ['calm', 'dense'], surface: ['paper', 'glass'] },
    dimensionOrder: ['density', 'surface'],
    layers: { root: {} },
    size: {
      small: { root: { height: { type: 'number', value: 24 } } },
      large: { root: { height: { type: 'number', value: 80 } } },
    },
    theme: {
      default: {
        base: {},
        variants: {
          'density=dense|surface=glass': { root: { opacity: { type: 'number', value: 0.73 } } },
          'density=calm|surface=paper': { root: { opacity: { type: 'number', value: 0.94 } } },
        },
      },
    },
  };
  const result = compileUiConfig(
    contract,
    {
      components: {
        'project-panel': { defaultVariants: { density: 'dense', surface: 'glass', size: 'large' } },
      },
    },
    { platform: 'apple' },
  );
  expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
  const config = createUiRuntimeConfig(result, {
    components: [],
    recipes: { ProjectPanel: { include: [{}] } },
  });
  const css = config.recipeDefinitions['project-panel'].css;
  expect(config.platform?.mode).toBe('apple');
  expect(css.compounds.map((item) => item.when)).toEqual([{ density: 'dense', surface: 'glass' }]);
  expect(config.css).toContain('--size_large');
  expect(config.css).not.toContain('--size_small');
  expect(config.css).toContain('0.73');
  expect(config.css).not.toContain('0.94');
  expect(result.files['sambl/recipe-types.ts']).toContain('"density"?: "calm" | "dense"');
});

it('excludes unused optional part recipes and restores shared and escaped uses', () => {
  const select = (...sites: UiRecipeSite[]) =>
    Object.keys(
      createUiRuntimeConfig(compiled, { components: [], sites }).recipeDefinitions,
    ).sort();
  const use = (component: string, part: string) => ({ component, part, props: {} });
  const root = use('Select', 'Root');
  expect(select(root)).toEqual(['select-item']);
  expect(select(root, use('Select', 'Content'))).toEqual(['dropdown', 'select-item']);
  expect(select(root, use('Dropdown', 'Root'))).toEqual(['dropdown', 'select-item']);
  expect(select(root, use('Select', '*'))).toEqual([
    'dropdown',
    'select-custom-item',
    'select-item',
  ]);
  const dropdown = createUiRuntimeConfig(compiled, {
    components: [],
    sites: [use('Dropdown', 'Root'), use('Dropdown', 'Separator')],
  });
  expect(dropdown.styleTokens.spacing?.['core.space.100']).toEqual('var(--spacing-core-space-100)');
  expect(dropdown.css).toContain('--spacing-core-space-100:');
  expect(select(use('Accordion', 'Root'))).toEqual(['accordion']);
  expect(select(use('Accordion', 'Root'), use('Accordion', 'IndicatorButton'))).toEqual([
    'accordion',
    'accordion-button',
  ]);
});

it('resolves a PascalCase public component to a lowerCamelCase project key', () => {
  const project = compileUiConfig(
    createDefaultTokenContract(),
    {
      components: {
        customAccent: {
          variants: {
            feel: {
              subtle: { root: { opacity: '0.3' } },
              strong: { root: { opacity: '0.9' } },
            },
          },
        },
      },
    },
    { platform: 'web' },
  );
  const config = createUiRuntimeConfig(project, {
    components: [],
    recipes: { CustomAccent: { include: [{ feel: 'subtle' }] } },
  });
  expect(config.recipeDefinitions.customAccent.css.staticSlots).toContain('root');
  expect(config.css).toContain('--feel_subtle');
  expect(config.css).not.toContain('--feel_strong');
});
