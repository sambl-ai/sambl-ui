import type { RecipeCssTemplates } from './recipe-css.types';
import type { RecipeFunction } from './system.types';

/** Class naming shared with the configuration compiler's CSS emitter. */
export const staticRecipeClass = {
  base: (name: string, slot: string) => `${name}__${slot}`,
  variant: (name: string, slot: string, axis: string, value: string) =>
    `${name}__${slot}--${axis}_${value.replace(/\s+/g, '')}`,
  compound: (name: string, slot: string, index: number) => `${name}__${slot}--compound_${index}`,
};

/** Select classes from a supplied configuration without interpreting styles in the browser. */
export function createStaticRecipe(
  css: RecipeCssTemplates,
  variantKeys: readonly string[],
  variantMap: Readonly<Record<string, readonly string[]>>,
): RecipeFunction {
  const slots = new Set(
    css.staticSlots ?? [
      ...Object.keys(css.base),
      ...Object.values(css.variants).flatMap((options) =>
        Object.values(options).flatMap((styles) => Object.keys(styles)),
      ),
      ...css.compounds.flatMap(({ css: styles }) => Object.keys(styles)),
    ],
  );
  const recipe = (values: Record<string, string | undefined> = {}) => {
    const selected = { ...css.defaults, ...values };
    return Object.fromEntries(
      [...slots].map((slot) => {
        const names = [staticRecipeClass.base(css.className, slot)];
        for (const [axis, value] of Object.entries(selected))
          if (value !== undefined)
            names.push(staticRecipeClass.variant(css.className, slot, axis, value));
        css.compounds.forEach(({ when, css: styles, slots: compoundSlots }, index) => {
          if (
            (styles[slot] || compoundSlots?.includes(slot)) &&
            Object.entries(when).every(([axis, value]) => selected[axis] === value)
          )
            names.push(staticRecipeClass.compound(css.className, slot, index));
        });
        return [slot, names.join(' ')];
      }),
    );
  };
  return Object.assign(recipe, { variantKeys, variantMap, css });
}
