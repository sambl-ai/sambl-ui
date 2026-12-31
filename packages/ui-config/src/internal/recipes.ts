import {
  type createTokenValueResolver,
  parseComponentLayerReference,
  parseComponentSelector,
  type TokenComponentSharedValue,
  type TokenComponentValue,
  type TokenContractV1,
  type TokenContractValidationIssue,
} from '@sambl/token-contract';
import type { UiComponentConfig, UiRecipeMetadata, UiSlotStyles } from '../types';
import { sortedEntries } from './json';
import { layerStyles } from './recipe-layers';
import { ensureSlotBase, mergeSlots, stateStyle } from './state-style';
import { compileTypographyStyles } from './typography';

type Component = TokenComponentValue | TokenComponentSharedValue;
type Rule = Record<string, string | UiSlotStyles> & { css: UiSlotStyles };
type Context = {
  contract: TokenContractV1;
  resolve: ReturnType<typeof createTokenValueResolver>;
  component: Component;
  config: UiComponentConfig;
  modeSelectors: Record<string, Record<string, string>>;
  diagnostics: TokenContractValidationIssue[];
  prefix: string;
  recipeKey: string;
  recipe: PandaSlotRecipe;
};

export type PandaSlotRecipe = {
  className: string;
  slots: string[];
  base: UiSlotStyles;
  variants: Record<string, Record<string, UiSlotStyles>>;
  defaultVariants: Record<string, string>;
  compoundVariants: Rule[];
};

const bySpecificity = ([left]: [string, unknown], [right]: [string, unknown]): number =>
  (parseComponentSelector(left)?.size ?? 0) - (parseComponentSelector(right)?.size ?? 0);

const addVariant = (
  recipe: PandaSlotRecipe,
  axis: string,
  value: string,
  style: UiSlotStyles,
): void => {
  recipe.variants[axis] ??= {};
  recipe.variants[axis][value] ??= {};
  mergeSlots(recipe.variants[axis][value], style);
};

const addRule = (
  recipe: PandaSlotRecipe,
  conditions: Record<string, string>,
  css: UiSlotStyles,
): void => {
  const keys = Object.keys(conditions);
  if (keys.length === 0) mergeSlots(recipe.base, css);
  else if (keys.length === 1) {
    const key = keys[0];
    if (key) addVariant(recipe, key, conditions[key] ?? '', css);
  } else recipe.compoundVariants.push({ ...conditions, css });
};

const stylesAt = (context: Context, branch: unknown, path: string): UiSlotStyles =>
  layerStyles(
    context.contract,
    context.resolve,
    branch,
    path,
    context.config,
    context.modeSelectors,
    context.diagnostics,
  );

const compileSizes = (context: Context): void => {
  const sizes = Object.keys(context.component.size);
  if (sizes.length === 0) return;
  if (sizes.length === 1 && sizes[0] === 'base') {
    mergeSlots(
      context.recipe.base,
      stylesAt(context, context.component.size.base, `${context.prefix}.size.base`),
    );
    return;
  }
  context.recipe.defaultVariants.size ??= sizes[0] ?? '';
  for (const size of sizes) {
    addVariant(
      context.recipe,
      'size',
      size,
      stylesAt(context, context.component.size[size], `${context.prefix}.size.${size}`),
    );
  }
};

const compileThemes = (context: Context): void => {
  const themes = Object.keys(context.component.theme ?? {});
  for (const theme of themes) {
    const value = context.component.theme?.[theme];
    if (!value) continue;
    const base = stylesAt(context, value.base, `${context.prefix}.theme.${theme}.base`);
    if (themes.length === 1) {
      mergeSlots(context.recipe.base, base);
      for (const styles of Object.values(context.recipe.variants.size ?? {}))
        mergeSlots(styles, base);
    } else {
      context.recipe.defaultVariants.theme ??= themes[0] ?? 'default';
      addVariant(context.recipe, 'theme', theme, base);
    }
    const variants = sortedEntries(value.variants ?? {}).sort(bySpecificity);
    for (const [selector, branch] of variants) {
      const conditions = parseComponentSelector(selector);
      if (!conditions) continue;
      const css = stylesAt(
        context,
        branch,
        `${context.prefix}.theme.${theme}.variants.${selector}`,
      );
      const axes = Object.fromEntries(conditions);
      if (themes.length > 1) axes.theme = theme;
      addRule(context.recipe, axes, css);
    }
  }
};

const compileDimensions = (context: Context): void => {
  for (const [axis, values] of sortedEntries(context.component.dimensions ?? {})) {
    context.recipe.variants[axis] ??= {};
    for (const value of values) context.recipe.variants[axis][value] ??= {};
    context.recipe.defaultVariants[axis] ??= values[0] ?? '';
  }
};

const compileTypography = (context: Context): void => {
  const compiled = compileTypographyStyles(
    context.contract,
    context.resolve,
    context.config.typography ?? {},
    context.modeSelectors,
  );
  context.diagnostics.push(...compiled.diagnostics);
  mergeSlots(context.recipe.base, compiled.base);
  const axis = context.config.typographyAxis ?? 'size';
  for (const [size, style] of sortedEntries(compiled.bySize)) {
    if (size === 'base' && Object.hasOwn(context.component.size, 'base'))
      mergeSlots(context.recipe.base, style);
    else addVariant(context.recipe, axis, size, style);
  }
};

const compileStates = (context: Context): void => {
  const states = sortedEntries(context.component.states ?? {}).sort(bySpecificity);
  for (const [selector, branch] of states) {
    const conditions = parseComponentSelector(selector);
    if (!conditions) continue;
    const dimensions: Record<string, string> = {};
    const states: Record<string, string> = {};
    for (const [axis, value] of conditions)
      (context.component.dimensions?.[axis] ? dimensions : states)[axis] = value;
    const css = stylesAt(context, branch, `${context.prefix}.states.${selector}`);
    context.recipe.compoundVariants.push({
      ...dimensions,
      css: stateStyle(css, states, context.config, context.recipeKey),
    });
  }
};

const compileOverrides = (context: Context): void => {
  for (const [axis, values] of sortedEntries(context.config.variants ?? {})) {
    for (const [value, styles] of sortedEntries(values))
      addVariant(context.recipe, axis, value, styles);
  }
};

export const compileRecipe = (
  contract: TokenContractV1,
  resolve: ReturnType<typeof createTokenValueResolver>,
  section: 'items' | 'shared',
  name: string,
  component: Component,
  config: UiComponentConfig,
  modeSelectors: Record<string, Record<string, string>>,
  diagnostics: TokenContractValidationIssue[],
): { recipe: PandaSlotRecipe; metadata: UiRecipeMetadata } => {
  const prefix = `components.${section}.${name}`;
  const compositions = Object.fromEntries(
    Object.entries(component.layers).flatMap(([layer, descriptor]) => {
      const target = parseComponentLayerReference(descriptor.extends);
      if (!target) return [];
      const [, childSection, childName] = target.split('.');
      return [
        [
          config.slots?.[layer] ?? layer,
          `${childSection === 'shared' ? 'shared-' : ''}${childName}`,
        ],
      ];
    }),
  );
  const recipe: PandaSlotRecipe = {
    className: `${section === 'shared' ? 'shared-' : ''}${name}`,
    slots: [
      ...new Set([
        ...Object.keys(component.layers)
          .filter((layer) => !component.layers[layer]?.extends)
          .map((layer) => config.slots?.[layer] ?? layer),
        ...Object.values(config.slots ?? {}),
        ...Object.keys(config.base ?? {}),
      ]),
    ].sort(),
    base: structuredClone(config.base ?? {}),
    variants: {},
    defaultVariants: { ...config.defaultVariants },
    compoundVariants: [],
  };
  const context: Context = {
    contract,
    resolve,
    component,
    config,
    modeSelectors,
    diagnostics,
    prefix,
    recipeKey: `${section === 'shared' ? 'shared-' : ''}${name}`,
    recipe,
  };
  compileSizes(context);
  compileTypography(context);
  compileThemes(context);
  compileDimensions(context);
  compileStates(context);
  compileOverrides(context);
  for (const [axis, value] of sortedEntries(recipe.defaultVariants)) {
    if (!Object.hasOwn(recipe.variants[axis] ?? {}, value)) {
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path: `${prefix}.config.defaultVariants.${axis}`,
        message: `Default variant ${axis}=${value} has no recipe value`,
        severity: 'error',
      });
    }
  }
  recipe.slots = [
    ...new Set([
      ...recipe.slots,
      ...Object.keys(recipe.base),
      ...Object.values(recipe.variants).flatMap((values) =>
        Object.values(values).flatMap(Object.keys),
      ),
      ...recipe.compoundVariants.flatMap((rule) => Object.keys(rule.css)),
    ]),
  ].sort();
  ensureSlotBase(recipe.base, recipe.slots);
  return {
    recipe,
    metadata: {
      component: name,
      section,
      slots: recipe.slots,
      ...(Object.keys(compositions).length ? { compositions } : {}),
      variants: Object.fromEntries(
        sortedEntries(recipe.variants).map(([axis, values]) => [axis, Object.keys(values).sort()]),
      ),
    },
  };
};
