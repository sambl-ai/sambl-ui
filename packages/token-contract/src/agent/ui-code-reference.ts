import type { TokenContractV1 } from '../contracts';
import { invalidChipAxes } from '../internal/chip-axes';
import { parseComponentSelector } from '../internal/component-selectors';
import { migrateComponentCategories } from '../migration';
import { libraryCategory, referenceCategory } from './ui-code-categories';
import { actionTextPart, presetsOf } from './ui-code-presets';
import {
  compositionsOf,
  entries,
  inheritedSizes,
  linkedPart,
  sizesOf,
  uiCodeOwner,
} from './ui-code-recipes';
import type {
  UiCodeApiManifest,
  UiCodeComponentReference,
  UiCodeComponentSection,
  UiCodeReferenceSnapshot,
} from './ui-code-reference.types';

export { linkedPart, uiCodeOwner } from './ui-code-recipes';
export type {
  UiCodeApiManifest,
  UiCodeComponentReference,
  UiCodeComponentSection,
  UiCodeComponentSummary,
  UiCodeReferenceSnapshot,
} from './ui-code-reference.types';

const publicPropsOf = (
  contract: TokenContractV1,
  publicApi: UiCodeApiManifest | undefined,
  name: string,
  reference?: UiCodeComponentReference,
): UiCodeComponentReference['publicProps'] => {
  const props = publicApi?.components[name]?.props;
  if (name === 'typography' && publicApi?.components[name]?.exportName === 'Typography') {
    const values = presetsOf(contract);
    if (values.length) return { ...props, preset: { values } };
  }
  if (!props) return undefined;
  return Object.fromEntries(
    Object.entries(props).filter(([key]) => key !== 'size' && !reference?.dimensions.includes(key)),
  );
};

function partPropsOf(
  publicApi: UiCodeApiManifest | undefined,
  name: string,
  contract: TokenContractV1,
  section: UiCodeComponentSection,
) {
  const api = publicApi?.components[name];
  const part = actionTextPart(name);
  if (part && api?.parts.includes(part)) {
    const values = presetsOf(contract);
    if (values.length)
      return { ...api.partProps, [part]: { ...api.partProps?.[part], preset: { values } } };
  }
  const chip = contract.components.items.chip;
  if (section === 'items' && name === 'chips' && chip && api?.parts.includes('Item')) {
    const sizes = sizesOf(chip);
    const intent = chip.dimensions?.intent;
    return {
      ...api.partProps,
      Item: {
        ...api.partProps?.Item,
        ...(sizes.length ? { size: { values: sizes } } : {}),
        ...(intent?.length ? { intent: { values: intent } } : {}),
      },
    };
  }
  const item = contract.components.items['list-item'];
  if (name === 'list' && api?.parts.includes('Item.Title') && item && sizesOf(item).length)
    return { ...api.partProps, Item: { size: { values: sizesOf(item) } } };
  return api?.partProps;
}

const getRecipe = (
  contract: TokenContractV1,
  name: string,
  section: 'items' | 'shared' = 'items',
  recipes = entries(contract),
): UiCodeComponentReference | null => {
  const component = recipes.find(
    (item) => item.name === name && item.section === section,
  )?.component;
  if (!component) return null;
  const chip = name === 'chips' && section === 'items' ? contract.components.items.chip : undefined;
  const intent = component.dimensions?.intent ?? chip?.dimensions?.intent;
  const dimensionValues = Object.fromEntries(
    Object.entries({ ...component.dimensions, ...(intent?.length ? { intent } : {}) }).sort(
      ([a], [b]) => a.localeCompare(b),
    ),
  );
  const issue =
    invalidChipAxes({ name, dimensionValues }) ??
    (chip && invalidChipAxes({ name: 'chip', dimensionValues: chip.dimensions }));
  if (issue) throw new RangeError(issue);
  const dimensionOrder = [
    ...new Set([...(component.dimensionOrder ?? []), ...Object.keys(dimensionValues).sort()]),
  ];
  // Child selectors can only describe the group when each condition has the same meaning.
  const inherited = Object.keys(chip?.states ?? {}).filter((selector) => {
    const conditions = parseComponentSelector(selector);
    return (
      conditions &&
      [...conditions].every(([key, value]) => {
        if (Object.hasOwn(chip?.dimensions ?? {}, key))
          return key === 'intent' && intent?.includes(value);
        return !Object.hasOwn(dimensionValues, key);
      })
    );
  });
  const stateSelectors = [
    ...new Set([...Object.keys(component.states ?? {}), ...inherited]),
  ].sort();
  const usedStateGroups = new Set(
    stateSelectors.flatMap((selector) =>
      [...(parseComponentSelector(selector)?.keys() ?? [])].filter(
        (key) => !Object.hasOwn(dimensionValues, key),
      ),
    ),
  );
  const stateGroups = Object.fromEntries(
    [...usedStateGroups]
      .sort()
      .map((key) => [
        key,
        Object.keys(contract.components.stateSchema?.groups[key]?.values ?? {}).sort(),
      ]),
  );
  const usedBy = recipes
    .flatMap((candidate) =>
      candidate.composes
        .filter((target) => target.component === name && target.section === section)
        .map(({ layer }) => ({
          section: candidate.section,
          component: candidate.name,
          layer,
        })),
    )
    .sort((left, right) => left.component.localeCompare(right.component));
  return {
    schemaVersion: 1,
    section,
    name,
    ...referenceCategory(contract.components, component.category),
    dimensions: Object.keys(dimensionValues).sort(),
    dimensionOrder,
    dimensionValues,
    sizes: sizesOf(component).length ? sizesOf(component) : inheritedSizes(name, contract),
    themes: Object.keys(component.theme ?? {}).sort(),
    layers: Object.fromEntries(
      Object.entries(component.layers).sort(([a], [b]) => a.localeCompare(b)),
    ),
    variantSelectors: Object.values(component.theme ?? {})
      .flatMap((theme) => Object.keys(theme.variants ?? {}))
      .sort(),
    stateSelectors,
    stateGroups,
    composes: compositionsOf(component.layers),
    usedBy,
  };
};

export const getUiCodeComponent = (
  contract: TokenContractV1,
  name: string,
  section: UiCodeComponentSection = 'items',
  publicApi?: UiCodeApiManifest,
): UiCodeComponentReference | null => {
  if (uiCodeOwner(name) !== name) return null;
  if (publicApi) {
    return (
      createUiCodeReferenceSnapshot(contract, publicApi).components.find(
        (c) => c.name === name && c.section === section,
      ) ?? null
    );
  }
  return section === 'library'
    ? null
    : getRecipe(
        { ...contract, components: migrateComponentCategories(contract.components) },
        name,
        section,
      );
};

/** Stable, portable artifact for CLI and MCP consumers. Never stores a second authored catalog. */
export const createUiCodeReferenceSnapshot = (
  source: TokenContractV1,
  publicApi?: UiCodeApiManifest,
): UiCodeReferenceSnapshot => {
  const contract = { ...source, components: migrateComponentCategories(source.components) };
  const recipes = entries(contract);
  return {
    kind: 'sambl-ui-code-reference',
    schemaVersion: 1,
    components: [
      ...recipes.flatMap(({ name, section }) => {
        const reference = getRecipe(contract, name, section, recipes);
        if (!reference) return [];
        const publicProps = publicPropsOf(contract, publicApi, name, reference);
        const partProps = partPropsOf(publicApi, name, contract, section);
        return [
          {
            ...reference,
            ...(publicProps ? { publicProps } : {}),
            ...(partProps ? { partProps } : {}),
          },
        ];
      }),
      ...Object.keys(publicApi?.components ?? {})
        .filter((name) => uiCodeOwner(name) === name && !recipes.some((item) => item.name === name))
        .sort()
        .map(
          (name): UiCodeComponentReference => ({
            schemaVersion: 1,
            name,
            section: 'library',
            ...libraryCategory(contract.components, name),
            dimensions: [],
            dimensionOrder: [],
            dimensionValues: {},
            sizes: inheritedSizes(name, contract),
            themes: [],
            layers: {},
            variantSelectors: [],
            stateSelectors: [],
            stateGroups: {},
            composes: [],
            usedBy: [],
            ...(publicPropsOf(contract, publicApi, name)
              ? { publicProps: publicPropsOf(contract, publicApi, name) }
              : {}),
            ...(partPropsOf(publicApi, name, contract, 'library')
              ? { partProps: partPropsOf(publicApi, name, contract, 'library') }
              : {}),
          }),
        ),
    ].sort(
      (left, right) =>
        left.name.localeCompare(right.name) || left.section.localeCompare(right.section),
    ),
    ...(publicApi ? { publicApi } : {}),
  };
};

export function uiCodeRecipeParts(
  component: UiCodeComponentReference,
  api?: UiCodeApiManifest,
): Record<string, string> {
  const paths: Record<string, string> = {};
  for (const link of [...component.composes, ...component.usedBy]) {
    const part = linkedPart(link.component);
    if (!part) continue;
    const family = api?.components[part.owner];
    if (family?.parts.some((name) => `${family.exportName}.${name}` === part.path))
      paths[`${link.section}.${link.component}`] = part.path;
  }
  return paths;
}
