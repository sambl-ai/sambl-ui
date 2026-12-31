import type { RecipeCssTemplates } from './recipe-css.types';
export interface RecipeFunction {
  (variants?: Record<string, string | undefined>): Record<string, string>;
  variantKeys: readonly string[];
  variantMap?: Readonly<Record<string, readonly string[]>>;
  css?: RecipeCssTemplates;
}

export interface SamblSystem {
  recipes: Record<string, RecipeFunction>;
  styleTokens?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  conditions?: Readonly<Record<string, readonly { query: string; selector?: string }[]>>;
  typography?: Readonly<Record<string, string>>;
  typographyValues?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  styleNonce?: string;
  loadStyleTokens?: (categories: readonly string[]) => Promise<void>;
}

declare const recipeRegistryBrand: unique symbol;

/** Augmented by the contract compiler in consumer projects. */
export interface GeneratedRecipeTypes {
  [recipeRegistryBrand]?: never;
}

import type {
  MediaCondition,
  ResponsiveValue,
  SamblCssProperties,
  SamblStyleProps,
  TypographyPreset,
} from './style-props.types';

type ScalarVariants<Name extends string> = Name extends keyof GeneratedRecipeTypes
  ? GeneratedRecipeTypes[Name]
  : Name extends keyof DefaultRecipeVariants
    ? DefaultRecipeVariants[Name]
    : Record<never, never>;
export type RecipeVariants<Name extends string> = {
  [Axis in keyof ScalarVariants<Name>]?: ResponsiveValue<ScalarVariants<Name>[Axis]>;
} & SamblStyleProps & {
    [Condition in MediaCondition]?: SamblCssProperties &
      ScalarVariants<Name> & { preset?: TypographyPreset };
  };

import type { DefaultRecipeVariants } from '../generated/default-recipe-types';

export type { DefaultRecipeVariants } from '../generated/default-recipe-types';
export type { TypographyPreset } from './style-props.types';
