import type { UiRecipeIncludes, UiRecipeSite, UiRuntimeConfig } from '../types';
import { siteRecipe } from './recipe-usage';

function selections(
  config: UiRuntimeConfig,
  name: string,
  raw: UiRecipeIncludes[string],
): UiRecipeSite[] {
  const [component, ...path] = name.split('.');
  const part = path.join('.') || 'Root';
  const key = siteRecipe(config, component, part);
  const recipe = key && config.recipeDefinitions[key];
  if (!recipe) throw new Error(`Unknown recipe owner "${name}"`);
  if (!Array.isArray(raw?.include) || !raw.include.length) {
    throw new Error(`Expected a non-empty recipes.${name}.include list`);
  }
  return raw.include.map((selection) => {
    if (!selection || typeof selection !== 'object' || Array.isArray(selection))
      throw new Error(`Expected an object in recipes.${name}.include`);
    const props: UiRecipeSite['props'] = {};
    for (const [axis, value] of Object.entries(selection)) {
      if (
        typeof value !== 'string' ||
        !Object.hasOwn(recipe.variantMap, axis) ||
        !recipe.variantMap[axis].includes(value)
      ) {
        throw new Error(`Unknown ${name} recipe option ${axis}=${String(value)}`);
      }
      props[axis] = [value];
    }
    return { component, part, props };
  });
}

/** Extra selections are additive. Never narrow a dynamic call site to the explicit examples. */
export function includeSites(config: UiRuntimeConfig, recipes?: UiRecipeIncludes) {
  if (recipes === undefined) return [];
  if (!recipes || typeof recipes !== 'object' || Array.isArray(recipes))
    throw new Error('Expected recipes to be an object keyed by component or recipe name');
  return Object.entries(recipes).flatMap(([name, options]) => selections(config, name, options));
}
