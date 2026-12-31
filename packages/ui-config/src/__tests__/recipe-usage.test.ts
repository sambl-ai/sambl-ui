import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';
import { recipeUsage, siteRecipe } from '../internal/recipe-usage';

const compiled = compileUiConfig(createDefaultTokenContract());
const config = createUiRuntimeConfig(compiled);
type Site = Parameters<typeof recipeUsage>[2][number];
const site = (component: string, part: string, props: Site['props'] = {}): Site => ({
  component,
  part,
  props,
});
const usage = (...sites: Site[]) => recipeUsage(config, compiled.metadata, sites);

describe('public recipe sites', () => {
  it('maps public roots, sections and flat components to the recipe they evaluate', () => {
    const expected = [
      ['Accordion', 'IndicatorButton', 'accordion-button'],
      ['Breadcrumbs', 'Item', 'breadcrumb'],
      ['Cell', 'Addon', 'shared-cell-addon'],
      ['Chips', 'Item', 'chip'],
      ['Dropdown', 'Separator', 'separator'],
      ['Field', 'Root', 'shared-field-shell'],
      ['List', 'Item', 'list-item'],
      ['Progress', 'Root', 'progress-bar'],
      ['SegmentedControl', 'Item', 'segment'],
      ['Select', 'Root', 'select-item'],
      ['Select', 'Content', 'dropdown'],
      ['Select', 'CustomItem', 'select-custom-item'],
      ['TabBar', 'Group', 'tab-bar-group'],
      ['Tabs', 'Root', 'tab'],
      ['Tooltip', 'Panel', 'tooltip-content'],
      ['Button', 'Root', 'button'],
      ['Input', 'Root', 'input'],
      ['Loader', 'Root', 'loader'],
      ['CharacterCount', '', 'character-count'],
      ['Markdown', 'Heading2', 'markdown'],
    ] as const;
    for (const [component, part, recipe] of expected)
      expect(siteRecipe(config, component, part)).toBe(recipe);
    for (const [component, part] of [
      ['Button', 'Label'],
      ['Chips', 'Item.Label'],
      ['Select', 'Trigger'],
      ['Button', '*'],
      ['Unknown', 'Root'],
    ])
      expect(siteRecipe(config, component ?? '', part ?? '')).toBeUndefined();
  });

  it('derives the action loader and merges it with direct loader sites', () => {
    const uses = usage(
      site('Button', 'Root', { size: ['700'], variant: ['primary'], intent: ['brand'] }),
      site('FlexButton', 'Root', { intent: ['negative'] }),
      site('Loader', 'Root', { variant: ['tone'], tone: ['light'] }),
    );
    expect(uses.get('button')).toEqual([
      { props: { size: ['700'], variant: ['primary'], intent: ['brand'] }, responsive: undefined },
    ]);
    expect(uses.get('loader')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ props: { variant: ['on-tone'], tone: ['brand'] } }),
        expect.objectContaining({ props: { variant: ['tone'], tone: ['negroni'] } }),
        expect.objectContaining({ props: { variant: ['tone'], tone: ['light'] } }),
      ]),
    );
    const dynamic = usage(site('Button', 'Root', { intent: null, variant: ['primary'] }));
    expect(dynamic.get('loader')?.every((value) => value.responsive)).toBe(true);
  });

  it('preserves defaults and inherited public child axes', () => {
    const uses = usage(
      site('Chips', 'Root', { size: ['700'], intent: ['brand'] }),
      site('Chips', 'Item'),
      site('SegmentedControl', 'Root', { size: ['500'] }),
      site('SegmentedControl', 'Item'),
      site('Field', 'Root', { size: ['600'] }),
      site('Input', 'Root'),
      site('Markdown', 'Heading2'),
    );
    expect(uses.get('chip')?.[0]?.props).toMatchObject({ size: ['700'], intent: ['brand'] });
    expect(uses.get('segment')?.[0]?.props.size).toEqual(['500']);
    expect(uses.get('input')?.[0]?.props.size).toEqual([null, '600']);
    expect(uses.get('markdown')?.[0]?.props.tag).toEqual(['h2']);
    expect(usage(site('Input', 'Root')).get('input')?.[0]?.props.size).toEqual([null]);
    expect(
      usage(site('Field', '*'), site('Input', 'Root')).get('input')?.[0]?.props.size,
    ).toBeNull();
  });

  it('keeps escaped components and derived dependencies whole', () => {
    const uses = usage(site('Button', 'Root', { size: ['600'] }), site('Button', '*'));
    expect(uses.has('button')).toBe(false);
    expect(uses.has('loader')).toBe(false);
  });

  it('projects a custom parent recipe into its composed child', () => {
    const contract = createDefaultTokenContract();
    contract.components.items['fixture-child'] = {
      dimensionOrder: [],
      dimensions: {},
      layers: { root: {} },
      size: {
        sm: { root: { height: { type: 'number', value: 40 } } },
        lg: { root: { height: { type: 'number', value: 56 } } },
      },
      theme: { default: { base: { root: {} } } },
    };
    contract.components.items['fixture-parent'] = {
      dimensionOrder: [],
      dimensions: {},
      layers: { root: {}, action: { extends: 'components.items.fixture-child' } },
      size: {
        sm: { root: { gap: { type: 'number', value: 8 } } },
        lg: { root: { gap: { type: 'number', value: 12 } } },
      },
      theme: { default: { base: { root: {} } } },
    };
    const custom = compileUiConfig(contract);
    const runtime = createUiRuntimeConfig(custom);
    expect(siteRecipe(runtime, 'FixtureChild', '')).toBe('fixture-child');
    const direct = recipeUsage(runtime, custom.metadata, [
      site('FixtureParent', 'Root', { size: ['lg'] }),
    ]);
    expect(direct.get('fixture-parent')?.[0]?.props.size).toEqual(['lg']);
    expect(direct.get('fixture-child')?.[0]?.props.size).toEqual(['lg']);
    const escaped = recipeUsage(runtime, custom.metadata, [site('FixtureParent', '*')]);
    expect(escaped.has('fixture-parent')).toBe(false);
    expect(escaped.has('fixture-child')).toBe(false);

    const child = runtime.recipeDefinitions['fixture-child'];
    child.variantKeys.push('density');
    child.variantMap.density = ['calm', 'dense'];
    // The unrelated direct site cannot constrain the implicit child of the parent.
    const uncertain = recipeUsage(runtime, custom.metadata, [
      site('FixtureChild', 'Root', { density: ['calm'] }),
      site('FixtureParent', 'Root', { size: ['lg'] }),
    ]);
    expect(uncertain.has('fixture-child')).toBe(false);
  });
});
