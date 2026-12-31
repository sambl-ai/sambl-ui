import { SegmentGroup as ArkSegmentGroup } from '@ark-ui/react/segment-group';
import { type ComponentPropsWithRef, createContext, useContext } from 'react';
import { recipe as segmentRecipe } from '../../generated/recipes/segment';
import { recipe as segmentedControlRecipe } from '../../generated/recipes/segmented-control';
import { createSamblElement, type RecipeVariants, type SamblComponent } from '../../system';
import {
  appendControlInput,
  nativeControlLabelProps,
} from '../../system/internal/append-control-input';
import { useSlotClasses } from '../../system/recipe-context';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeRoot = createRoot(
  'segmented-control',
  ArkSegmentGroup.Root,
  'root',
  segmentedControlRecipe,
);
function NativeItem({
  children,
  asChild,
  ...props
}: ComponentPropsWithRef<typeof ArkSegmentGroup.Item>) {
  return (
    <ArkSegmentGroup.Item {...props} asChild={asChild}>
      {appendControlInput(
        children,
        <ArkSegmentGroup.ItemHiddenInput {...nativeControlLabelProps(props)} />,
        asChild,
      )}
    </ArkSegmentGroup.Item>
  );
}

const RecipeItem = createRoot('segment', NativeItem, 'root', segmentRecipe);
const RecipeItemControl = createPart('segment', 'control', ArkSegmentGroup.ItemControl);
const FocusRing = createPart('segment', 'focus-ring', 'span');
type ItemProps = ComponentPropsWithRef<typeof RecipeItem>;
const SizeContext = createContext<ItemProps['size']>(undefined);

function Item({ size, ...props }: ItemProps) {
  const inheritedSize = useContext(SizeContext);
  const className = useSlotClasses('segmented-control', ['item'], props.className);
  return <RecipeItem {...props} size={size ?? inheritedSize} className={className} />;
}

function Root({
  children,
  size,
  orientation = 'horizontal',
  ...props
}: ComponentPropsWithRef<typeof RecipeRoot>) {
  return (
    <SizeContext.Provider value={size}>
      <RecipeRoot {...props} size={size} orientation={orientation}>
        {children}
      </RecipeRoot>
    </SizeContext.Provider>
  );
}

function ItemControl({ children, ...props }: ComponentPropsWithRef<typeof RecipeItemControl>) {
  if (props.asChild) return <RecipeItemControl {...props}>{children}</RecipeItemControl>;
  return (
    <RecipeItemControl {...props}>
      {children}
      <FocusRing aria-hidden="true" />
    </RecipeItemControl>
  );
}

const ItemComponent = Object.assign(
  Item as SamblComponent<typeof ArkSegmentGroup.Item, RecipeVariants<'segment'>>,
  {
    Content: createPart('segment', 'content', 'span'),
    Label: createPart('segment', ['content', 'label'], ArkSegmentGroup.ItemText),
    Control: ItemControl as typeof RecipeItemControl,
    Icon: createIconPart('segment'),
  },
);

export const SegmentedControl = {
  Root: Root as typeof RecipeRoot,
  Indicator: createSamblElement(ArkSegmentGroup.Indicator),
  Item: ItemComponent,
};
