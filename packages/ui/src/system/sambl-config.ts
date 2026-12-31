import type { RecipeCssTemplates } from './recipe-css.types';
import { createStaticRecipe } from './static-recipe';
import type { SamblSystem } from './system.types';

/** Portable compiler output. The UI package does not embed or import a design configuration. */
export interface SamblConfig {
  platform?: { readonly collection: string; readonly mode: string };
  css: string;
  recipeDefinitions: Readonly<
    Record<
      string,
      {
        readonly css: RecipeCssTemplates;
        readonly variantKeys: readonly string[];
        readonly variantMap: Readonly<Record<string, readonly string[]>>;
      }
    >
  >;
  styleTokens?: SamblSystem['styleTokens'];
  conditions?: SamblSystem['conditions'];
  typography?: SamblSystem['typography'];
  typographyValues?: SamblSystem['typographyValues'];
}

const systems = new WeakMap<SamblConfig, SamblSystem>();

/** Materialize class selectors once; CSS remains precompiled data installed by the provider. */
export function createSamblSystem(config: SamblConfig): SamblSystem {
  const cached = systems.get(config);
  if (cached) return cached;
  const system: SamblSystem = {
    styleTokens: config.styleTokens,
    conditions: config.conditions,
    typography: config.typography,
    typographyValues: config.typographyValues,
    recipes: Object.fromEntries(
      Object.entries(config.recipeDefinitions).map(([name, definition]) => [
        name,
        createStaticRecipe(definition.css, definition.variantKeys, definition.variantMap),
      ]),
    ),
  };
  systems.set(config, system);
  return system;
}
