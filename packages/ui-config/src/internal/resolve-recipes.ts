import type { UiConfigCompilation, UiRuntimeConfig } from '../types';
import { recipeKey } from './emit';

// Most components read their own kebab-case recipe. Keep only exceptions here and check
// them against the UI package's import graph in tests (the UI build itself needs ui-config).
const componentRecipes = new Map<string, string[]>([
  ['accordion', ['accordion', 'accordion-button']],
  ['breadcrumbs', ['breadcrumb', 'breadcrumbs']],
  ['button', ['button', 'loader']],
  ['cell', ['shared-cell', 'shared-cell-addon']],
  ['chips', ['chip', 'chips']],
  ['dropdown', ['dropdown', 'select-item', 'separator']],
  ['field', ['shared-field-shell']],
  ['flex-button', ['flex-button', 'loader']],
  ['input', ['input', 'loader']],
  ['list', ['list-item', 'shared-list']],
  ['progress', ['progress-bar']],
  ['segmented-control', ['segment', 'segmented-control']],
  ['select', ['dropdown', 'select-custom-item', 'select-item']],
  ['tab-bar', ['tab-bar', 'tab-bar-group', 'tab-bar-item']],
  ['tabs', ['tab']],
  ['tooltip', ['tooltip', 'tooltip-content']],
]);

const withoutRecipes = new Set([
  'box',
  'flex',
  'hstack',
  'vstack',
  'h-stack',
  'v-stack',
  'icon',
  'typography',
  'sambl-provider',
  'create-list-collection',
  'create-toaster',
  'create-sambl-element',
  'create-sambl-system',
  'create-static-recipe',
  'use-sambl-system',
]);

const kebab = (name: string) =>
  name
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase();

/** Project recipes may be authored with either kebab-case or lowerCamelCase keys. */
export function directRecipeKey(config: UiRuntimeConfig, name: string) {
  const camel = name.slice(0, 1).toLowerCase() + name.slice(1);
  return [name, kebab(name), camel].find((key) => Object.hasOwn(config.recipeDefinitions, key));
}

/** Public export names and recipe keys share this resolver with usage analysis. */
export function componentRecipeKeys(config: UiRuntimeConfig, name: string): string[] {
  if (name === '*') return Object.keys(config.recipeDefinitions);
  const key = kebab(name);
  const dependencies = componentRecipes.get(key);
  if (dependencies) return dependencies;
  if (Object.hasOwn(config.recipeDefinitions, name)) return [name];
  if (withoutRecipes.has(key)) return [];
  const recipe = directRecipeKey(config, name);
  if (recipe) return [recipe];
  throw new Error(`Unknown UI component or recipe: ${name}`);
}

/** Resolve public exports first, then follow project-specific layer links between recipe keys. */
export function resolveUiRecipes(
  config: UiRuntimeConfig,
  components: readonly string[],
  metadata?: UiConfigCompilation['metadata'],
): string[] {
  const children = new Map(
    metadata?.recipes.map(({ component, section, compositions }) => [
      recipeKey(component, section),
      Object.values(compositions ?? {}),
    ]),
  );
  const keys = new Set(components.flatMap((name) => componentRecipeKeys(config, name)));
  // Set iteration visits newly added children once, even for shared or cyclic links.
  for (const key of keys) {
    if (!Object.hasOwn(config.recipeDefinitions, key))
      throw new Error(`Missing runtime recipe: ${key}`);
    for (const child of children.get(key) ?? []) keys.add(child);
  }
  return [...keys].sort();
}
