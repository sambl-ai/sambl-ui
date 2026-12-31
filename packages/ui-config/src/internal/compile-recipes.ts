import type { TokenComponentSharedValue, TokenContractV1 } from '@sambl/token-contract';
import type {
  UiComponentConfig,
  UiConfig,
  UiConfigCompilation,
  UiConfigDiagnostic,
} from '../types';
import { pandaExportName, recipeKey } from './emit';
import { sortedEntries } from './json';
import { compileRecipe, type PandaSlotRecipe } from './recipes';
import type { ValueResolver } from './style-values';

const authoredComponent = (config: UiComponentConfig): TokenComponentSharedValue => {
  const layers = new Set([
    ...Object.keys(config.slots ?? {}),
    ...Object.values(config.slots ?? {}),
    ...Object.keys(config.base ?? {}),
    ...Object.keys(config.layerSelectors ?? {}),
    ...Object.keys(config.propertyMap ?? {}),
    ...Object.keys(config.typography ?? {}),
    ...Object.keys(config.stateSelectorsBySlot ?? {}),
    ...Object.values(config.variants ?? {}).flatMap((values) =>
      Object.values(values).flatMap(Object.keys),
    ),
  ]);
  return {
    dimensions: {},
    dimensionOrder: [],
    layers: Object.fromEntries([...layers].sort().map((layer) => [layer, {}])),
    size: {},
    theme: { default: { base: {} } },
  };
};

export function compileRecipes(
  contract: TokenContractV1,
  effectiveConfig: UiConfig,
  resolve: ValueResolver,
  selectors: Record<string, Record<string, string>>,
  diagnostics: UiConfigDiagnostic[],
) {
  const recipes: Record<string, PandaSlotRecipe> = {};
  const metadata: UiConfigCompilation['metadata'] = { recipes: [] };
  const exportOwners = new Map<string, string>();
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of sortedEntries(contract.components[section] ?? {})) {
      const key = recipeKey(name, section);
      const exportName = pandaExportName(key);
      const owner = exportOwners.get(exportName);
      if (owner) {
        diagnostics.push({
          code: 'SCHEMA_INVALID',
          path: `components.${section}.${name}`,
          message: `Recipe export ${exportName} collides with ${owner}`,
          severity: 'error',
        });
        continue;
      }
      exportOwners.set(exportName, key);
      const result = compileRecipe(
        contract,
        resolve,
        section,
        name,
        component,
        effectiveConfig.components?.[key] ?? {},
        selectors,
        diagnostics,
      );
      recipes[exportName] = result.recipe;
      metadata.recipes.push(result.metadata);
    }
  }
  for (const [key, componentConfig] of sortedEntries(effectiveConfig.components ?? {})) {
    const section = key.startsWith('shared-') ? 'shared' : 'items';
    const name = section === 'shared' ? key.slice('shared-'.length) : key;
    if (!name) {
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path: `config.components.${key}`,
        message: 'Shared component name cannot be empty',
        severity: 'error',
      });
      continue;
    }
    if (Object.hasOwn(contract.components[section] ?? {}, name)) continue;
    const exportName = pandaExportName(key);
    const owner = exportOwners.get(exportName);
    if (owner) {
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path: `config.components.${key}`,
        message: `Recipe export ${exportName} collides with ${owner}`,
        severity: 'error',
      });
      continue;
    }
    const result = compileRecipe(
      contract,
      resolve,
      section,
      name,
      authoredComponent(componentConfig),
      componentConfig,
      selectors,
      diagnostics,
    );
    exportOwners.set(exportName, key);
    recipes[exportName] = result.recipe;
    metadata.recipes.push(result.metadata);
  }
  return { recipes, metadata };
}
