import { RadioGroup as ArkRadioGroup, useRadioGroupItemContext } from '@ark-ui/react/radio-group';
import type { ComponentProps } from 'react';
import { recipe as radioRecipe } from '../../generated/recipes/radio';
import {
  appendControlInput,
  nativeControlLabelProps,
} from '../../system/internal/append-control-input';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeItemControl = createPart('radio', 'root', ArkRadioGroup.ItemControl);
const FocusRing = createPart('radio', 'focus-ring', 'span');
const RecipeIndicator = createIconPart('radio', 'icon', '0 0 24 24');

function Indicator({ children, ...props }: ComponentProps<typeof RecipeIndicator>) {
  const item = useRadioGroupItemContext();
  if (!item.checked) return null;
  const useDefault = children === undefined && !props.as && !props.asChild && !props.viewBox;
  return (
    <RecipeIndicator {...props}>
      {useDefault ? <circle cx="12" cy="12" r="7" fill="currentColor" /> : children}
    </RecipeIndicator>
  );
}

function ItemControl({ children, ...props }: ComponentProps<typeof RecipeItemControl>) {
  if (props.asChild) return <RecipeItemControl {...props}>{children}</RecipeItemControl>;
  return (
    <RecipeItemControl {...props}>
      <FocusRing aria-hidden="true" />
      {children}
    </RecipeItemControl>
  );
}

function NativeItem({ children, asChild, ...props }: ComponentProps<typeof ArkRadioGroup.Item>) {
  return (
    <ArkRadioGroup.Item {...props} asChild={asChild}>
      {appendControlInput(
        children,
        <ArkRadioGroup.ItemHiddenInput {...nativeControlLabelProps(props)} />,
        asChild,
      )}
    </ArkRadioGroup.Item>
  );
}

export const Radio = {
  Root: createRoot('radio', ArkRadioGroup.Root, null, radioRecipe),
  Item: createPart('radio', 'interactive', NativeItem),
  ItemControl,
  Indicator: Indicator as typeof RecipeIndicator,
};
