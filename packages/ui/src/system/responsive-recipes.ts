import { responsiveRanges } from './responsive-ranges';
import type { RecipeFunction, SamblSystem } from './system.types';

export type VariantValues = Record<string, string | Record<string, string | undefined> | undefined>;
export const recipeCss = Symbol('sambl.recipe.css');
export type RecipeSlots = Record<string, string> & { [recipeCss]?: string };
/** Must match the marker emitted by @sambl/ui-config's recipe-css compiler. */
const recipeSelectorPlaceholder = '__SAMBL_RECIPE_SELECTOR__';

function hash(value: string): string {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++)
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return (result >>> 0).toString(36);
}

function selectedValues(values: VariantValues, active: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [axis, value] of Object.entries(values)) {
    if (typeof value === 'string') result[axis] = value;
    else if (value) {
      if (value.base !== undefined) result[axis] = value.base;
      for (const condition of active)
        if (value[condition] !== undefined) result[axis] = value[condition];
    }
  }
  return result;
}

function stylesFor(
  templates: RecipeCssTemplates,
  values: Record<string, string>,
): Record<string, string> {
  const resolved = { ...templates.defaults, ...values };
  const result = { ...templates.base };
  const append = (styles: Record<string, string>) => {
    for (const [slot, css] of Object.entries(styles)) result[slot] = (result[slot] ?? '') + css;
  };
  for (const [axis, value] of Object.entries(resolved))
    append(templates.variants[axis]?.[value] ?? {});
  for (const { when, css } of templates.compounds) {
    if (Object.entries(when).every(([axis, value]) => resolved[axis] === value)) append(css);
  }
  return result;
}

/** Select precompiled CSS; no viewport reads, hydration switch, or runtime token/config interpretation. */
export function resolveRecipe(
  recipe: RecipeFunction | undefined,
  values: VariantValues,
  system: SamblSystem,
): RecipeSlots {
  if (!recipe) return {};
  const keys = [
    ...new Set(
      Object.values(values).flatMap((value) =>
        typeof value === 'object' && value
          ? Object.keys(value).filter((key) => key !== 'base')
          : [],
      ),
    ),
  ];
  const templates = recipe.css;
  if (!keys.length) return recipe(selectedValues(values, []));
  if (!templates) throw new Error('Regenerate @sambl/ui-config to use responsive recipe variants');
  if (templates.staticSlots !== undefined)
    throw new Error(
      `Recipe "${templates.className}" was generated for static values. Keep responsive recipe templates when using responsive props.`,
    );
  const ranges = responsiveRanges(keys, system.conditions);
  const resolved = ranges.map(({ query, selector, active }) => ({
    query,
    selector,
    styles: stylesFor(templates, selectedValues(values, active)),
  }));
  // Identity depends on the selected CSS. Unused template options can be large and
  // do not affect this responsive rendering.
  const id = hash(JSON.stringify([templates.className, values, resolved]));
  const classes: RecipeSlots = {};
  const render = (styles: Record<string, string>, scope = '&') =>
    Object.entries(styles)
      .map(([slot, css]) => {
        const name = `sambl-recipe-${id}-${slot}`;
        classes[slot] = `${templates.className}__${slot} ${name}`;
        return css.replaceAll(
          recipeSelectorPlaceholder,
          `:is(${scope.replaceAll('&', `.${name}`)})`,
        );
      })
      .join('');
  // Every viewport interval gets a complete recipe. An unconditional base selection
  // would leak declarations that are absent from a later variant (e.g. a background).
  const parts: Array<{ queries: string[]; body: string }> = [];
  for (const { query, selector, styles } of resolved) {
    const body = render(styles, selector);
    const previous = parts.at(-1);
    if (previous?.body === body) previous.queries.push(query.slice('@media '.length));
    else parts.push({ queries: [query.slice('@media '.length)], body });
  }
  // Adjacent intervals with identical declarations can share a media rule. Keep
  // their boundaries and source order, including exact-width points and scopes.
  const css = parts.map(({ queries, body }) => `@media ${queries.join(', ')}{${body}}`).join('');
  classes[recipeCss] = `@layer reset, base, tokens, recipes, utilities;@layer utilities{${css}}`;
  return classes;
}

import type { RecipeCssTemplates } from './recipe-css.types';
