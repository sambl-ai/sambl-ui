import { Portal } from '@ark-ui/react/portal';
import {
  Select as ArkSelect,
  type CollectionItem,
  type SelectRootComponentProps,
  useSelectContext,
} from '@ark-ui/react/select';
import { type ComponentProps, useContext } from 'react';
import { recipe as dropdownRecipe } from '../../generated/recipes/dropdown';
import { recipe as customRecipe } from '../../generated/recipes/select-custom-item';
import { recipe as selectItemRecipe } from '../../generated/recipes/select-item';
import { createSamblElement, type SamblElementProps } from '../../system';
import { OverlayFocus, PointerFocus } from '../../system/internal/overlay-focus';
import { RecipeScope } from '../../system/recipe-context';
import { createPart, createRoot, useRootRecipe } from '../../system/recipe-parts';
import type { RecipeVariants } from '../../system/system.types';
import { createIconPart } from '../icon/internal/create-icon-part';

type SelectRootProps<Item extends CollectionItem> = Omit<
  SamblElementProps<typeof ArkSelect.Root<Item>>,
  keyof RecipeVariants<'select-item'>
> &
  RecipeVariants<'select-item'>;

const StyledSelectRoot = createSamblElement(ArkSelect.Root) as typeof ArkSelect.Root;

function Root<Item extends CollectionItem>(props: SelectRootProps<Item>) {
  const { collection, ...rest } = props;
  const { nativeProps, slots } = useRootRecipe('select-item', rest, selectItemRecipe);
  const native = nativeProps as Partial<SelectRootComponentProps<Item>>;
  return (
    <RecipeScope name="select-item" slots={slots}>
      <OverlayFocus>
        <StyledSelectRoot<Item> {...native} collection={collection} />
      </OverlayFocus>
    </RecipeScope>
  );
}

function Label(props: ComponentProps<typeof ArkSelect.Label>) {
  const select = useSelectContext();
  // Ark targets the hidden form control. A label click should activate the visible trigger.
  return <ArkSelect.Label htmlFor={select.getTriggerProps().id} {...props} />;
}

const BaseItem = createPart('select-item', 'root', ArkSelect.Item);

function Item({
  loading = false,
  children,
  ...props
}: ComponentProps<typeof BaseItem> & {
  loading?: boolean;
}) {
  return (
    <BaseItem {...props} data-loading={loading ? '' : undefined} aria-busy={loading || undefined}>
      {children}
    </BaseItem>
  );
}

const Surface = createRoot('dropdown', ArkSelect.Content, 'root', dropdownRecipe);
function Content(props: ComponentProps<typeof Surface>) {
  const pointer = useContext(PointerFocus);
  return <Surface {...props} data-sambl-pointer={pointer ? '' : undefined} />;
}

const Graphic = createIconPart();
const ItemGraphic = createIconPart('select-item', 'indicator');

function selectIndicator(Behavior: typeof ArkSelect.Indicator, Part = Graphic) {
  function Indicator(props: ComponentProps<typeof Graphic>) {
    return (
      <Behavior asChild>
        <Part {...props} />
      </Behavior>
    );
  }
  return Indicator as typeof Graphic;
}

export const Select = {
  Root,
  Label: createSamblElement(Label),
  Control: createSamblElement(ArkSelect.Control),
  Trigger: createSamblElement(ArkSelect.Trigger),
  ValueText: createSamblElement(ArkSelect.ValueText),
  Indicator: selectIndicator(ArkSelect.Indicator),
  HiddenSelect: createSamblElement(ArkSelect.HiddenSelect),
  Portal,
  Positioner: createSamblElement(ArkSelect.Positioner),
  Content: Content as typeof Surface,
  ItemGroup: createSamblElement(ArkSelect.ItemGroup),
  ItemGroupLabel: createPart('dropdown', 'group-label', ArkSelect.ItemGroupLabel),
  Item,
  ItemText: createPart('select-item', 'content', ArkSelect.ItemText),
  ItemIndicator: selectIndicator(ArkSelect.ItemIndicator, ItemGraphic),
  CustomItem: createRoot('select-custom-item', ArkSelect.Item, 'root', customRecipe),
  CustomItemText: createPart('select-custom-item', 'content', ArkSelect.ItemText),
  CustomItemIndicator: selectIndicator(ArkSelect.ItemIndicator),
};
