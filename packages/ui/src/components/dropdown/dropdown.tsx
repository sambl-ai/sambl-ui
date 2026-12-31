import { Menu as ArkMenu } from '@ark-ui/react/menu';
import { Portal } from '@ark-ui/react/portal';
import { type ComponentProps, useContext } from 'react';
import { recipe as dropdownRecipe } from '../../generated/recipes/dropdown';
import { recipe as selectItemRecipe } from '../../generated/recipes/select-item';
import { recipe as separatorRecipe } from '../../generated/recipes/separator';
import { createSamblElement } from '../../system';
import { OverlayFocus, PointerFocus } from '../../system/internal/overlay-focus';
import { createPart, createRoot } from '../../system/recipe-parts';

const RecipeRoot = createRoot('dropdown', ArkMenu.Root, null, dropdownRecipe);
function Root(props: ComponentProps<typeof RecipeRoot>) {
  return (
    <OverlayFocus>
      <RecipeRoot {...props} />
    </OverlayFocus>
  );
}
const Surface = createPart('dropdown', 'root', ArkMenu.Content);
function Content(props: ComponentProps<typeof Surface>) {
  const pointer = useContext(PointerFocus);
  return <Surface {...props} data-sambl-pointer={pointer ? '' : undefined} />;
}

const StyledSeparator = createRoot('separator', ArkMenu.Separator, 'root', separatorRecipe);
function SeparatorSlot(props: ComponentProps<typeof StyledSeparator>) {
  return (
    <StyledSeparator
      aria-orientation="horizontal"
      data-direction="horizontal"
      marginBlock="core.space.100"
      {...props}
    />
  );
}

/** An action menu. Use Select for choosing a value submitted with a form. */
export const Dropdown = {
  Root: Root as typeof RecipeRoot,
  Trigger: createSamblElement(ArkMenu.Trigger),
  Portal,
  Positioner: createSamblElement(ArkMenu.Positioner),
  Content: Content as typeof Surface,
  Items: createPart('dropdown', 'items', 'div'),
  Item: createRoot('select-item', ArkMenu.Item, 'root', selectItemRecipe),
  ItemText: createPart('select-item', 'content', ArkMenu.ItemText),
  ItemGroup: createSamblElement(ArkMenu.ItemGroup),
  ItemGroupLabel: createPart('dropdown', 'group-label', ArkMenu.ItemGroupLabel),
  Separator: SeparatorSlot,
};
