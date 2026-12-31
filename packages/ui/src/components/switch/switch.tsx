import { Switch as ArkSwitch } from '@ark-ui/react/switch';
import type { ComponentProps } from 'react';
import { recipe as switchRecipe } from '../../generated/recipes/switch';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

const RecipeControl = createPart('switch', 'root', ArkSwitch.Control);
const FocusRing = createPart('switch', 'focus-ring', 'span');

function Control({ children, ...props }: ComponentProps<typeof RecipeControl>) {
  if (props.asChild) return <RecipeControl {...props}>{children}</RecipeControl>;
  return (
    <RecipeControl {...props}>
      <FocusRing aria-hidden="true" />
      {children}
    </RecipeControl>
  );
}

const StyledHiddenInput = createSamblElement(ArkSwitch.HiddenInput);

function HiddenInput(props: ComponentProps<typeof StyledHiddenInput>) {
  return <StyledHiddenInput {...props} role={props.role ?? 'switch'} />;
}

export const Switch = {
  Root: createRoot('switch', ArkSwitch.Root, 'interactive', switchRecipe),
  Control,
  Thumb: createPart('switch', 'knob', ArkSwitch.Thumb),
  Label: createSamblElement(ArkSwitch.Label),
  HiddenInput,
};
