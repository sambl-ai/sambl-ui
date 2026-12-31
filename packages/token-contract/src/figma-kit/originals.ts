import { linkedPart } from '../agent/ui-code-recipes';
import layers from './original-layers.json';
import catalog from './original-masters.json';
import parts from './original-parts.json';
import type { FigmaKitFamily, FigmaKitLayer, FigmaKitVariable } from './types';

type Tree = [number, ...Tree[]];
type Master = {
  name: string;
  properties: NonNullable<FigmaKitFamily['source']>['properties'];
  variants: { sourceId: string; axes: Record<string, string>; tree: Tree }[];
  requires: string[];
  layout?: Record<string, unknown>;
};
type Template = Omit<FigmaKitLayer, 'bindings' | 'source'> & {
  source: NonNullable<FigmaKitLayer['source']>;
  bindings: Record<string, string>;
};
const masters = catalog.source as unknown as Record<string, Master>;
const nodes = [...layers, ...parts] as unknown as Template[];
// Public parts must own the same native masters used by the captured instances.
const recipes = new Map([
  ...Object.entries(catalog.pub),
  ['chip', '652:2326'],
  ['segment', '702:2411'],
  ['list-item', '1671:6216'],
  ['input', '379:897'],
  ['textarea', '1557:4801'],
] as [string, string][]);
const publicRecipes = new Map([...recipes].map(([recipe, id]) => [id, recipe]));
const publicName = (recipe: string) =>
  (recipe.endsWith('-field') ? undefined : linkedPart(recipe)?.path) ??
  recipe
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');

export const originalName = (recipe: string) =>
  recipes.has(recipe) ? publicName(recipe) : undefined;

type Variables = ReadonlyMap<string, FigmaKitVariable>;
function bindings(paths: Record<string, string>, variables: Variables) {
  return Object.fromEntries(
    Object.entries(paths).map(([field, path]) => {
      const addon = path.replace(
        /^(components\.shared\.input\.size\.[^.]+)\.root\.gap$/,
        '$1.addon.gap',
      );
      const value = variables.get(addon) ?? variables.get(path);
      if (!value) throw new Error(`Missing project variable ${path}`);
      return [field, value];
    }),
  );
}

// Each captured tree stores one immutable layer index followed by its ordered children.
// Variable references are contract paths, never IDs or resolved values from the source file.
function expand([index, ...children]: Tree, variables: Variables): FigmaKitLayer {
  const node = nodes[index];
  const source = { ...node.source };
  if (source.imageBase64 === true) source.imageBase64 = catalog.image;
  if (source.overrides)
    source.overrides = source.overrides.map(([path, override]) => [
      path,
      override.bindings
        ? {
            ...override,
            bindings: bindings(override.bindings as Record<string, string>, variables),
          }
        : override,
    ]);
  return {
    ...node,
    source,
    bindings: bindings(node.bindings, variables),
    ...(children.length ? { children: children.map((child) => expand(child, variables)) } : {}),
  };
}

export function originalFamilies(keys: string[], variables: Variables, unsupported: string[]) {
  const requested = new Set(keys);
  const ordered = new Map<string, FigmaKitFamily>();
  const failed = new Set<string>();
  function visit(id: string): boolean {
    if (ordered.has(id)) return true;
    if (failed.has(id)) return false;
    const master = masters[id];
    failed.add(id);
    if (!master?.requires.every(visit)) return false;
    const recipe = publicRecipes.get(id);
    try {
      const variants = master.variants.map(({ tree, ...variant }) => ({
        ...variant,
        root: expand(tree, variables),
      }));
      ordered.set(id, {
        name: recipe ? publicName(recipe) : master.name,
        recipe: recipe ?? master.name,
        source: {
          id,
          layout: master.layout,
          properties: master.properties,
          requires: master.requires,
        },
        variants,
      });
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Missing project variable '))
        return false;
      throw error;
    }
  }
  for (const key of keys) {
    const id = recipes.get(key);
    if (!id || !visit(id)) unsupported.push(key);
  }
  const families: FigmaKitFamily[] = [];
  const dependencies: FigmaKitFamily[] = [];
  for (const family of ordered.values()) {
    (requested.has(family.recipe) ? families : dependencies).push(family);
  }
  return { families, dependencies };
}
