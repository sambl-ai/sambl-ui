import type { UiRecipeSite as RecipeSite, UiConfigCompilation, UiRuntimeConfig } from '../types';
import { recipeKey } from './emit';
import { inheritedSiteUse, optionalRecipeKeys, type RecipeUse, siteRecipe } from './recipe-site';
import { componentRecipeKeys } from './resolve-recipes';

export type { RecipeUse } from './recipe-site';
export { siteRecipe } from './recipe-site';

const loaderTone: Record<string, string> = {
  brand: 'brand',
  neutral: 'neutral',
  positive: 'absinthe',
  negative: 'negroni',
  warning: 'prosecco',
  info: 'curacao',
};

function values(
  config: UiRuntimeConfig,
  recipe: string,
  use: RecipeUse,
  axis: string,
  fallback: string,
): string[] | undefined {
  const source = use.props[axis];
  if (source === null) {
    const variants = config.recipeDefinitions[recipe]?.variantMap[axis];
    // A dynamic prop can also evaluate to undefined. ActionLoader uses its own defaults.
    return variants ? [...new Set([...variants, fallback])] : undefined;
  }
  return [...new Set((source ?? [fallback]).map((value) => value ?? fallback))];
}

function actionLoaderUse(
  config: UiRuntimeConfig,
  parent: 'button' | 'flex-button',
  use: RecipeUse,
): RecipeUse[] | undefined {
  const intents = values(config, parent, use, 'intent', 'brand');
  const variants =
    parent === 'button' ? values(config, parent, use, 'variant', 'primary') : ['secondary'];
  if (!intents || !variants || intents.some((intent) => !loaderTone[intent])) return;
  return intents.flatMap((intent) =>
    variants.map((variant) => ({
      props: {
        tone: [loaderTone[intent]],
        variant: [parent === 'button' && variant === 'primary' ? 'on-tone' : 'tone'],
      },
      responsive: use.responsive || use.props.intent === null || use.props.variant === null,
    })),
  );
}

function inputLoaderUse(config: UiRuntimeConfig): RecipeUse {
  const allowed = config.recipeDefinitions.loader?.variantMap;
  return {
    props: {
      ...(allowed?.variant?.includes('tone') ? { variant: ['tone'] } : {}),
      ...(allowed?.tone?.includes('brand-extra') ? { tone: ['brand-extra'] } : {}),
    },
  };
}
function compositionChildren(metadata: UiConfigCompilation['metadata']): Map<string, string[]> {
  return new Map(
    metadata.recipes.map(({ component, section, compositions }) => [
      recipeKey(component, section),
      Object.values(compositions ?? {}),
    ]),
  );
}

/** A contract layer extends its child at the parent's selected dimensions. */
function compositionUse(
  config: UiRuntimeConfig,
  parent: string,
  child: string,
  use: RecipeUse,
): RecipeUse | undefined {
  const parentDefinition = config.recipeDefinitions[parent];
  const childDefinition = config.recipeDefinitions[child];
  if (!parentDefinition || !childDefinition) return;
  const props: RecipeUse['props'] = {};
  for (const axis of childDefinition.variantKeys) {
    if (!parentDefinition.variantKeys.includes(axis)) return;
    const source = use.props[axis];
    if (source === null) {
      props[axis] = null;
      continue;
    }
    const fallback = parentDefinition.css.defaults[axis];
    if (!source) {
      if (!fallback || !childDefinition.variantMap[axis]?.includes(fallback)) return;
      props[axis] = [fallback];
      continue;
    }
    if (!source.length || (!fallback && source.includes(null))) return;
    props[axis] = source
      .map((value) => value ?? fallback)
      .filter((value): value is string => typeof value === 'string');
    if (
      props[axis]?.some(
        (value) => value === null || !childDefinition.variantMap[axis]?.includes(value),
      )
    )
      return;
  }
  return { props, responsive: use.responsive };
}

/** Narrow only sites whose recipe and inherited values are known. Missing keys retain full CSS. */
export function recipeUsage(
  config: UiRuntimeConfig,
  metadata: UiConfigCompilation['metadata'],
  sites: readonly RecipeSite[],
): Map<string, RecipeUse[]> {
  const uses = new Map<string, RecipeUse[]>();
  for (const key of optionalRecipeKeys(sites)) uses.set(key, []);
  const full = new Set<string>();
  const children = compositionChildren(metadata);
  const hasChipItem = sites.some(({ component, part }) => component === 'Chips' && part === 'Item');
  const add = (key: string, use: RecipeUse): void => {
    if (!Object.hasOwn(config.recipeDefinitions, key) || full.has(key)) return;
    const previous = uses.get(key);
    if (previous) previous.push(use);
    else uses.set(key, [use]);
  };
  const keepFull = (key: string): void => {
    const todo = [key];
    for (const name of todo) {
      if (full.has(name)) continue;
      full.add(name);
      uses.delete(name);
      todo.push(...(children.get(name) ?? []));
    }
  };
  const addComposed = (key: string, use: RecipeUse, parents = new Set<string>()): void => {
    if (parents.has(key)) return;
    add(key, use);
    const path = new Set([...parents, key]);
    for (const child of children.get(key) ?? []) {
      const projected = compositionUse(config, key, child, use);
      if (projected) addComposed(child, projected, path);
      // Chips.Item receives a separate size and intent projection from its GroupDefaults.
      // Other unknown composition edges must not be narrowed by an unrelated direct site.
      else if (!(key === 'chips' && child === 'chip' && hasChipItem)) keepFull(child);
    }
  };

  for (const site of sites) {
    if (site.part === '*') {
      for (const key of componentRecipeKeys(config, site.component)) keepFull(key);
      continue;
    }
    const key = siteRecipe(config, site.component, site.part);
    if (!key) continue;
    const use = inheritedSiteUse(config, site, sites);
    addComposed(key, use);
    if (key === 'button' || key === 'flex-button') {
      const loaderUses = actionLoaderUse(config, key, use);
      if (loaderUses) for (const item of loaderUses) addComposed('loader', item);
      else keepFull('loader');
    }
    if (key === 'input') addComposed('loader', inputLoaderUse(config));
  }
  return uses;
}
