import type { UiRecipeSite, UiRuntimeConfig } from '../types';

type Use = Pick<UiRecipeSite, 'props' | 'responsive'>;
type Definitions = UiRuntimeConfig['recipeDefinitions'];
type Templates = Definitions[string]['css'];
export type RecipeSelections = ReadonlyMap<string, readonly Use[]>;

function matches(use: Use, axis: string, value: string, defaults: Templates['defaults']) {
  const options = use.props[axis];
  if (options === null) return true;
  if (!options) return defaults[axis] === value;
  return options.some((option) => (option ?? defaults[axis]) === value);
}

// A compound has to match one actual site. Unioning axes first would invent new combinations.
function narrow(css: Templates, uses: readonly Use[]): Templates {
  const variants = Object.fromEntries(
    Object.entries(css.variants).map(([axis, options]) => [
      axis,
      Object.fromEntries(
        Object.entries(options).filter(([value]) =>
          uses.some((use) => matches(use, axis, value, css.defaults)),
        ),
      ),
    ]),
  );
  const compounds = css.compounds.filter(({ when }) =>
    uses.some((use) =>
      Object.entries(when).every(([axis, value]) => matches(use, axis, value, css.defaults)),
    ),
  );
  return { ...css, variants, compounds };
}

function staticMetadata(original: Templates, selected: Templates): Templates {
  // Keep even slots that only have declarations in an unused variant. Their public class
  // names remain available to callers and to nested selectors in the same contract.
  const slots = new Set([
    ...Object.keys(original.base),
    ...Object.values(original.variants).flatMap((values) =>
      Object.values(values).flatMap(Object.keys),
    ),
    ...original.compounds.flatMap(({ css }) => Object.keys(css)),
  ]);
  return {
    className: selected.className,
    defaults: selected.defaults,
    staticSlots: [...slots],
    base: {},
    variants: {},
    compounds: selected.compounds.map(({ when, css }) => ({
      when,
      css: {},
      slots: Object.keys(css).filter((key) => css[key]),
    })),
  };
}

/** Keep compound indices identical in the stylesheet and class resolver. Never modify the full
 * compilation, which is also used by subsequent Vite updates and complete type generation. */
export function selectDefinitions(source: Definitions, selection?: RecipeSelections) {
  const styles: Definitions = {};
  const runtime: Definitions = {};
  for (const [key, definition] of Object.entries(source)) {
    const uses = selection?.get(key);
    if (!uses) {
      styles[key] = runtime[key] = definition;
      continue;
    }
    if (!uses.length) continue;
    const css = narrow(definition.css, uses);
    const responsive = uses.some(
      (use) => use.responsive || definition.variantKeys.some((axis) => use.props[axis] === null),
    );
    styles[key] = { ...definition, css };
    runtime[key] = responsive
      ? styles[key]
      : { ...definition, css: staticMetadata(definition.css, css) };
  }
  return { styles, runtime };
}
