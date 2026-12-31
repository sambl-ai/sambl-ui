import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import { recipeMetadata } from '@sambl/ui-config/platforms';

export type PreviewVariant = Record<string, string>;
type Binding = { prop: string; axis: string; options: readonly string[]; initial: string };

const recipeNames: Record<string, string> = {
  Cell: 'shared-cell',
  List: 'shared-list',
  Field: 'shared-field-shell',
};
const nonVariantAxes = new Set(['state', 'isFilled', 'segments', 'position', 'semanticState']);

const kebab = (value: string): string => value.toLowerCase().replaceAll(' ', '-');
const normalized = (value: string): string => value.toLowerCase().replaceAll(/[^a-z0-9]/g, '');
const label = (prop: string): string =>
  prop.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase());

function runtimeBindings(name: string): Binding[] {
  const recipeName = recipeNames[name] ?? kebab(name);
  const recipe = recipeMetadata[recipeName];
  const publicProps =
    uiCodeApiManifest.components[kebab(name) as keyof typeof uiCodeApiManifest.components];
  const authoredProps =
    name === 'Nav Bar Center'
      ? uiCodeApiManifest.components['nav-bar'].partProps.Center
      : publicProps && 'props' in publicProps
        ? publicProps.props
        : undefined;
  const optionsByProp = {
    ...recipe?.variantMap,
    ...(name === 'Chips' ? { intent: recipeMetadata.chip.variantMap.intent } : {}),
    ...Object.fromEntries(
      Object.entries(authoredProps ?? {})
        .filter(([, definition]) => !('type' in definition && definition.type === 'boolean'))
        .map(([prop, metadata]) => [prop, metadata.values]),
    ),
  };
  return Object.entries(optionsByProp)
    .filter(([prop]) => !nonVariantAxes.has(prop) && !(name === 'Semantic Text' && prop === 'size'))
    .map(([prop, options]) => ({
      prop,
      axis: name === 'Semantic Text' && prop === 'variant' ? 'Style' : label(prop),
      options,
      initial: recipe?.defaults[prop] ?? options[0] ?? '',
    }));
}

export function runtimeVariants(name: string): PreviewVariant[] {
  const bindings = runtimeBindings(name);
  const cases = recipeMetadata[recipeNames[name] ?? kebab(name)]?.variantCases;
  if (cases?.length)
    return cases.map((item) =>
      Object.fromEntries(
        bindings.map((binding) => [
          binding.axis,
          previewValue(name, binding, item[binding.prop] ?? binding.initial, {}),
        ]),
      ),
    );
  return bindings.reduce<PreviewVariant[]>(
    (variants, binding) =>
      variants.flatMap((variant) =>
        binding.options.map((value) => ({
          ...variant,
          [binding.axis]: previewValue(name, binding, value, {}),
        })),
      ),
    [{}],
  );
}

function previewValue(
  name: string,
  binding: Binding,
  value: string,
  axes: Record<string, string[]>,
): string {
  if (name === 'Cell' && binding.prop === 'size') return value === 'md' ? 'Medium' : 'Large';
  return axes[binding.axis]?.find((option) => normalized(option) === normalized(value)) ?? value;
}

/** Runtime variant options come from the compiled contract and public component API. */
export function storyControls(
  name: string,
  axes: Record<string, string[]>,
  initial: PreviewVariant,
) {
  const bindings = runtimeBindings(name);
  const args: PreviewVariant = Object.fromEntries(
    bindings.map(({ prop, initial: value }) => [prop, value]),
  );
  const argTypes = Object.fromEntries(
    bindings.map(({ prop, options }) => [
      prop,
      {
        name: prop,
        control: 'select' as const,
        options,
        description: 'Component prop from the runtime contract or authored component API.',
        table: { category: 'Component props' },
      },
    ]),
  );
  return {
    args,
    argTypes,
    adapt(values: Record<string, unknown>): PreviewVariant {
      const variant = { ...initial };
      const selected = Object.fromEntries(
        bindings.map((binding) => [binding.prop, values[binding.prop] ?? args[binding.prop]]),
      );
      const cases = recipeMetadata[recipeNames[name] ?? kebab(name)]?.variantCases;
      if (
        cases?.length &&
        !cases.some((item) =>
          bindings.every((binding) => item[binding.prop] === selected[binding.prop]),
        )
      ) {
        const nearest = cases.find((item) => item.variant === selected.variant) ?? cases[0];
        for (const binding of bindings)
          selected[binding.prop] = nearest[binding.prop] ?? binding.initial;
      }
      for (const binding of bindings) {
        const value = selected[binding.prop];
        if (typeof value === 'string')
          variant[binding.axis] = previewValue(name, binding, value, axes);
      }
      return variant;
    },
  };
}
