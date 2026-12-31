import { createContext, type ReactNode, useContext } from 'react';
import { type RecipeSlots, recipeCss, type VariantValues } from './responsive-recipes';
import { RuntimeStyle } from './runtime-style';
import { useSamblSystem } from './sambl-provider';

type SlotClasses = RecipeSlots;
type RecipeScopes = Record<string, SlotClasses>;

const RecipeContext = createContext<RecipeScopes>({});

export const InputSizeContext = createContext<VariantValues[string]>(undefined);
export interface RecipeScopeProps {
  children: ReactNode;
  name: string;
  slots: SlotClasses;
  size?: VariantValues[string];
}

export function RecipeScope({ children, name, slots, size }: RecipeScopeProps) {
  const parent = useContext(RecipeContext);
  const system = useSamblSystem();
  const css = slots[recipeCss];
  return (
    <RecipeContext.Provider value={{ ...parent, [name]: slots }}>
      {css && (
        <RuntimeStyle
          id={Object.values(slots)[0]?.split(' ').at(-1) ?? 'sambl-recipe'}
          css={css}
          precedence="sambl-recipes"
          nonce={system.styleNonce}
        />
      )}
      {name === 'input' ? <InputSizeContext value={size}>{children}</InputSizeContext> : children}
    </RecipeContext.Provider>
  );
}

export function useSlotClass(name: string, slot: string, className?: string): string | undefined {
  return useSlotClasses(name, [slot], className);
}

export function useSlotClasses(
  name: string,
  slots: readonly string[],
  className?: string,
): string | undefined {
  const scopes = useContext(RecipeContext);
  const recipeClasses = slots.map((slot) => scopes[name]?.[slot]);
  return [...recipeClasses, className].filter(Boolean).join(' ') || undefined;
}
