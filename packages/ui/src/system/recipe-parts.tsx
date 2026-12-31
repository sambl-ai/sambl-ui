import type { ElementType } from 'react';
import { createSamblElement } from './create-sambl-element';
import { RecipeScope, useSlotClasses } from './recipe-context';
import { resolveRecipe, type VariantValues } from './responsive-recipes';
import { useSamblSystem } from './sambl-provider';
import type { SamblComponent, SamblElementProps } from './style-props.types';
import type { RecipeFunction, RecipeVariants } from './system.types';

type StyledProps = { className?: string };

function splitVariants(
  props: Record<string, unknown>,
  variantKeys: readonly string[],
  conditions: readonly string[],
): { nativeProps: Record<string, unknown>; variants: VariantValues } {
  const nativeProps: Record<string, unknown> = {};
  const variants: VariantValues = {};
  for (const [key, value] of Object.entries(props)) {
    if (variantKeys.includes(key)) {
      if (typeof value === 'string' || (value && typeof value === 'object'))
        variants[key] = value as VariantValues[string];
    } else {
      nativeProps[key] = value;
    }
  }
  for (const condition of conditions) {
    const group = props[condition];
    if (!group || typeof group !== 'object') continue;
    const remaining = { ...group } as Record<string, unknown>;
    for (const [key, value] of Object.entries(group)) {
      if (!variantKeys.includes(key) || typeof value !== 'string') continue;
      const previous = variants[key];
      variants[key] = {
        ...(typeof previous === 'string' ? { base: previous } : previous),
        [condition]: value,
      };
      delete remaining[key];
    }
    nativeProps[condition] = remaining;
  }
  return { nativeProps, variants };
}

export function useRootRecipe(
  name: string,
  props: Record<string, unknown>,
  fallback?: RecipeFunction,
) {
  const system = useSamblSystem();
  const recipe = system.recipes[name] ?? fallback;
  const { nativeProps, variants } = splitVariants(
    props,
    recipe?.variantKeys ?? [],
    Object.keys(system.conditions ?? {}),
  );
  return { nativeProps, variants, slots: resolveRecipe(recipe, variants, system) };
}

/** Internal compositions use a preferred variant only when the active config declares it. */
export function useRecipePreferences<Name extends string>(
  name: Name,
  preferred: Record<string, string>,
  fallback: RecipeFunction,
): RecipeVariants<Name> {
  const recipe = useSamblSystem().recipes[name] ?? fallback;
  return Object.fromEntries(
    Object.entries(preferred).filter(([key, value]) => recipe.variantMap?.[key]?.includes(value)),
  ) as RecipeVariants<Name>;
}

type RootProps<Name extends string, Element extends ElementType> = Omit<
  SamblElementProps<Element>,
  keyof RecipeVariants<Name>
> &
  RecipeVariants<Name>;

export function createRoot<Name extends string, Element extends ElementType>(
  name: Name,
  Component: Element,
  rootSlot: string | null = 'root',
  fallback?: RecipeFunction,
): SamblComponent<Element, RecipeVariants<Name>> {
  type NativeProps = SamblElementProps<Element> & StyledProps;
  type Props = RootProps<Name, Element>;
  const Render = createSamblElement(Component) as ElementType;
  function Root(props: Props) {
    const { nativeProps, variants, slots } = useRootRecipe(name, props, fallback);
    const native = nativeProps as NativeProps;
    const className = rootSlot
      ? [slots[rootSlot], native.className].filter(Boolean).join(' ') || undefined
      : native.className;
    return (
      <RecipeScope name={name} slots={slots} size={variants.size}>
        <Render {...native} className={className} data-sambl-root={name} />
      </RecipeScope>
    );
  }
  return Root as SamblComponent<Element, RecipeVariants<Name>>;
}

export function createPart<Name extends string, Element extends ElementType>(
  name: Name,
  slot: string | readonly string[],
  Component: Element,
) {
  type Props = SamblElementProps<Element> & StyledProps;
  const Render = createSamblElement(Component) as ElementType;
  const slots = typeof slot === 'string' ? [slot] : slot;
  function Part(props: Props) {
    const className = useSlotClasses(name, slots, props.className);
    const stateRoot = slots.some((key) => key === 'root' || key === 'surface' || key === 'header');
    return (
      <Render {...props} className={className} data-sambl-root={stateRoot ? name : undefined} />
    );
  }
  return Part as SamblComponent<Element>;
}
