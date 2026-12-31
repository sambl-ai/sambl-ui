import type { TokenContractV1, TokenLeaf } from '../contracts';
import { componentStructureIssue } from '../internal/component-structure';
import { cloneJsonValue, isRecord } from '../internal/json';
import { normalizeMediaWidths } from '../internal/media-widths';
import { removeLegacyFigmaVariableScopes } from '../internal/metadata';
import { isTokenLeaf } from '../internal/tokens';
import { migrateComponentCategories } from './component-categories';
import { migrateSemanticTextVariant } from './semantic-text';

export type ComponentSizeMigration = {
  contract: TokenContractV1;
  /** Canonical old token or branch path to its new path. */
  pathMap: Record<string, string>;
};

type Branch = Record<string, unknown>;

const isCanonicalBranch = (value: unknown): boolean =>
  isRecord(value) &&
  Object.entries(value).every(
    ([layer, properties]) =>
      layer === 'extends' ||
      (isRecord(properties) &&
        !isTokenLeaf(properties) &&
        Object.values(properties).every(isTokenLeaf)),
  );

const isCanonicalSize = (size: Branch): boolean => {
  const keys = Object.keys(size);
  if (keys.length === 0) return true;
  if (keys.length === 1) return keys[0] === 'base' && isCanonicalBranch(size.base);
  if (Object.hasOwn(size, 'base')) return false;
  const numeric = keys.map((key) => /^\d+$/.test(key));
  return numeric.every(Boolean) || numeric.every((value) => !value)
    ? Object.values(size).every(isCanonicalBranch)
    : false;
};

const isDirectLayer = (key: string, value: unknown): boolean =>
  isTokenLeaf(value) ||
  (isRecord(value) && Object.values(value).some(isTokenLeaf)) ||
  key === 'root' ||
  key === 'content';

const flattenedSegments = (segments: string[]): [string, string] => {
  if (segments.length === 1) return ['root', segments[0] ?? ''];
  if (segments.length === 2) return [segments[0] ?? '', segments[1] ?? ''];
  if (segments[0] === 'root' || segments[0] === 'content')
    return [segments[0], segments.slice(1).join('-')];
  return [segments.slice(0, -1).join('-'), segments.at(-1) ?? ''];
};

const insertLeaf = (branch: Branch, segments: string[], leaf: TokenLeaf, path: string): string => {
  const [layer, property] = flattenedSegments(segments);
  const properties = isRecord(branch[layer]) ? branch[layer] : {};
  if (Object.hasOwn(properties, property))
    throw new Error(`Component size migration collision at ${path}: ${layer}.${property}`);
  properties[property] = leaf;
  branch[layer] = properties;
  return `${layer}.${property}`;
};

const flattenBranch = (
  source: unknown,
  oldPrefix: string,
  newPrefix: string,
  pathMap: Record<string, string>,
  target: Branch = {},
): Branch => {
  if (!isRecord(source)) return target;
  const visit = (value: unknown, segments: string[]): void => {
    if (segments.length === 1 && segments[0] === 'extends') {
      target.extends = value;
      return;
    }
    if (isTokenLeaf(value)) {
      const oldPath = `${oldPrefix}.${segments.join('.')}`;
      const relativePath = insertLeaf(target, segments, value, oldPath);
      const newPath = `${newPrefix}.${relativePath}`;
      if (newPath !== oldPath) pathMap[oldPath] = newPath;
      if (segments.length > 2 && segments[0] !== 'root' && segments[0] !== 'content') {
        const oldLayer = `${oldPrefix}.${segments.slice(0, -1).join('.')}`;
        const newLayer = `${newPrefix}.${relativePath.split('.')[0]}`;
        pathMap[oldLayer] = newLayer;
      }
      return;
    }
    if (!isRecord(value)) return;
    for (const [key, child] of Object.entries(value)) visit(child, [...segments, key]);
  };
  for (const [key, value] of Object.entries(source)) visit(value, [key]);
  return target;
};

const themeBases = (component: Record<string, unknown>): [string, Branch][] => {
  const theme = isRecord(component.theme) ? component.theme : {};
  if (Object.keys(theme).length === 0) theme.default = { base: {} };
  component.theme = theme;
  return Object.entries(theme).map(([name, rawRecipe]) => {
    const recipe = isRecord(rawRecipe) ? rawRecipe : {};
    const base = isRecord(recipe.base) ? recipe.base : {};
    recipe.base = base;
    theme[name] = recipe;
    return [name, base];
  });
};

const moveDirectToThemes = (
  component: Record<string, unknown>,
  size: Branch,
  direct: string[],
  named: string[],
  prefix: string,
  pathMap: Record<string, string>,
): void => {
  const defaults = Object.fromEntries(direct.map((key) => [key, size[key]]));
  const common = flattenBranch(defaults, prefix, prefix, {});
  for (const key of named) {
    const branch = flattenBranch(size[key], `${prefix}.${key}`, `${prefix}.${key}`, {});
    for (const [layer, properties] of Object.entries(branch)) {
      const commonProperties = common[layer];
      if (!isRecord(properties) || !isRecord(commonProperties)) continue;
      for (const property of Object.keys(properties)) {
        if (Object.hasOwn(commonProperties, property))
          throw new Error(
            `Component size migration overlap at ${prefix}.${key}.${layer}.${property}`,
          );
      }
    }
  }
  const themes = themeBases(component);
  const fallbackTheme = themes.some(([name]) => name === 'default')
    ? 'default'
    : [...themes].sort(([left], [right]) => left.localeCompare(right))[0]?.[0];
  for (const [theme, base] of themes) {
    const recipePrefix = prefix.replace(/\.size$/, `.theme.${theme}.base`);
    flattenBranch(defaults, prefix, recipePrefix, theme === fallbackTheme ? pathMap : {}, base);
  }
  const recipePrefix = prefix.replace(/\.size$/, `.theme.${fallbackTheme}.base`);
  for (const key of direct) {
    if (isRecord(size[key]) && !isTokenLeaf(size[key]))
      pathMap[`${prefix}.${key}`] = `${recipePrefix}.${key}`;
    delete size[key];
  }
};

const migrateComponent = (
  component: Record<string, unknown>,
  prefix: string,
  pathMap: Record<string, string>,
): void => {
  if (!isRecord(component.size)) return;
  const size = component.size;
  const keys = Object.keys(size);
  if (isCanonicalSize(size)) return;
  if (keys.length === 0 || Object.hasOwn(size, 'base')) return;
  const direct = keys.filter((key) => isDirectLayer(key, size[key]));
  const named = keys.filter((key) => !direct.includes(key));
  if (named.length === 0) {
    component.size = {
      base: flattenBranch(size, prefix, `${prefix}.base`, pathMap),
    };
    pathMap[prefix] = `${prefix}.base`;
    for (const key of direct) {
      if (isRecord(size[key]) && !isTokenLeaf(size[key]))
        pathMap[`${prefix}.${key}`] = `${prefix}.base.${key}`;
    }
    return;
  }
  if (direct.length) moveDirectToThemes(component, size, direct, named, prefix, pathMap);
  if (named.length === 1) {
    const oldKey = named[0] ?? '';
    const oldPrefix = `${prefix}.${oldKey}`;
    const branch = flattenBranch(size[oldKey], oldPrefix, `${prefix}.base`, pathMap);
    component.size = { base: branch };
    pathMap[oldPrefix] = `${prefix}.base`;
    return;
  }
  for (const key of named) {
    const branchPrefix = `${prefix}.${key}`;
    size[key] = flattenBranch(size[key], branchPrefix, branchPrefix, pathMap);
  }
};

const rewriteReferences = (value: unknown, pathMap: Record<string, string>): unknown => {
  if (typeof value === 'string')
    return value.replace(/\{([^{}]+)\}/g, (match, path: string) => {
      const prefix = Object.keys(pathMap)
        .filter((candidate) => path === candidate || path.startsWith(`${candidate}.`))
        .sort((left, right) => right.length - left.length)[0];
      const replacement = prefix ? `${pathMap[prefix]}${path.slice(prefix.length)}` : undefined;
      return replacement ? `{${replacement}}` : match;
    });
  if (Array.isArray(value)) return value.map((child) => rewriteReferences(child, pathMap));
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, rewriteReferences(child, pathMap)]),
  );
};

const remapScopeKeys = <T>(
  scopes: Record<string, T>,
  pathMap: Record<string, string>,
): Record<string, T> => {
  const result: Record<string, T> = {};
  for (const [path, value] of Object.entries(scopes)) {
    const migratedPath = pathMap[path] ?? path;
    if (Object.hasOwn(result, migratedPath))
      throw new Error(`Component size migration collision at metadata.${migratedPath}`);
    result[migratedPath] = value;
  }
  return result;
};

const migrateModeCollectionDefault = (definition: Record<string, unknown>): void => {
  const modes = definition.modes;
  const legacyDefault = definition.defaultMode;
  if (Array.isArray(modes) && typeof legacyDefault === 'string' && modes.includes(legacyDefault))
    definition.modes = [legacyDefault, ...modes.filter((mode) => mode !== legacyDefault)];
  delete definition.defaultMode;
};

/** Migrates legacy component categories, axes, sizes and media storage, preserving authored token values. */
export const migrateTokenContractComponentSizes = (
  source: TokenContractV1,
): ComponentSizeMigration => {
  const contract = cloneJsonValue(source);
  if (componentStructureIssue(contract.components)) return { contract, pathMap: {} };
  contract.components = migrateComponentCategories(contract.components);
  removeLegacyFigmaVariableScopes(contract);
  normalizeMediaWidths(contract);
  const pathMap: Record<string, string> = {};
  for (const definition of Object.values(contract.modeCollections))
    migrateModeCollectionDefault(definition as Record<string, unknown>);
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of Object.entries(contract.components[section] ?? {})) {
      migrateComponent(component, `components.${section}.${name}.size`, pathMap);
      if (name === 'semantic-text')
        migrateSemanticTextVariant(component, `components.${section}.${name}`, pathMap);
    }
  }
  const metadata = contract.metadata;
  if (metadata?.semanticColorScopes)
    metadata.semanticColorScopes = remapScopeKeys(metadata.semanticColorScopes, pathMap);
  return { contract: rewriteReferences(contract, pathMap) as TokenContractV1, pathMap };
};
