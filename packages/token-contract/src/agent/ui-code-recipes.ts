import type {
  TokenComponentSharedValue,
  TokenComponentValue,
  TokenContractV1,
  TokenLayerDefinitions,
} from '../contracts';
import { parseComponentLayerReference } from '../internal/component-layer-reference';

// These are recipe identities in project data, never additional JSX imports.
const linkedParts = new Map([
  ['chip', { owner: 'chips', path: 'Chips.Item' }],
  ...[
    'phone-field',
    'password-field',
    'search-field',
    'text-field',
    'textarea-field',
    'field-wrapper',
    'field-shell',
    'masked-field',
  ].map((name) => [name, { owner: 'field', path: 'Field.Control' }] as const),
  ['accordion-button', { owner: 'accordion', path: 'Accordion.IndicatorButton' }],
  ['breadcrumb', { owner: 'breadcrumbs', path: 'Breadcrumbs.Item' }],
  ['list-item', { owner: 'list', path: 'List.Item' }],
  ['select-item', { owner: 'select', path: 'Select.Item' }],
  ['select-custom-item', { owner: 'select', path: 'Select.CustomItem' }],
  ['tab', { owner: 'tabs', path: 'Tabs.Trigger' }],
  ['tab-bar-item', { owner: 'tab-bar', path: 'TabBar.Item' }],
  ['tab-bar-group', { owner: 'tab-bar', path: 'TabBar.Group' }],
  ['tooltip-content', { owner: 'tooltip', path: 'Tooltip.Panel' }],
  ['progress-bar', { owner: 'progress', path: 'Progress.Root' }],
  ['input-addon-start', { owner: 'input', path: 'Input.AddonStart' }],
  ['input-addon-end', { owner: 'input', path: 'Input.AddonEnd' }],
  ['segment', { owner: 'segmented-control', path: 'SegmentedControl.Item' }],
  ['cell-addon', { owner: 'cell', path: 'Cell.Addon' }],
]);
export const linkedPart = (key: string) => linkedParts.get(key);
export const uiCodeOwner = (name: string): string => linkedPart(name)?.owner ?? name;

const rootRecipes = new Map([
  ['progress', 'progress-bar'],
  ['tabs', 'tab'],
  ['select', 'select-item'],
]);

export const compositionsOf = (layers: TokenLayerDefinitions) =>
  Object.entries(layers)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([layer, descriptor]) => {
      const path = parseComponentLayerReference(descriptor.extends);
      if (!path) return [];
      const [, section, component] = path.split('.');
      if (section !== 'items' && section !== 'shared') return [];
      return [{ layer, section, component } as const];
    });

export function entries(contract: TokenContractV1) {
  const recipes = (['items', 'shared'] as const).flatMap((section) =>
    Object.entries(contract.components[section] ?? {}).map(([name, component]) => ({
      name,
      section,
      component,
      composes: compositionsOf(component.layers),
    })),
  );
  // Preserve both endpoints of every edge before projecting recipe keys to public families.
  const targets = new Set(
    recipes.flatMap((recipe) => recipe.composes.map((link) => `${link.section}.${link.component}`)),
  );
  return recipes.flatMap((recipe) => {
    const { section, name, composes } = recipe;
    const owner = uiCodeOwner(name);
    if (owner === name) return [recipe];
    // Preserve data for composed fields and the individual chip even without explicit layer extensions.
    const nodes =
      owner === 'field' || name === 'chip' || composes.length || targets.has(`${section}.${name}`)
        ? [recipe]
        : [];
    if (
      rootRecipes.get(owner) === name &&
      !Object.hasOwn(contract.components[section] ?? {}, owner)
    ) {
      nodes.push({ ...recipe, name: owner });
    }
    return nodes;
  });
}
export const sizesOf = (component: TokenComponentValue | TokenComponentSharedValue): string[] =>
  Object.keys(component.size ?? {})
    .filter((size) => size !== 'base')
    .sort();
export function inheritedSizes(name: string, contract: TokenContractV1) {
  const shell = contract.components.shared?.['field-shell'];
  return shell && name === 'field' ? sizesOf(shell) : [];
}
