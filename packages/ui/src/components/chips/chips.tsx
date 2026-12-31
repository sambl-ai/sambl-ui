import { ToggleGroup as ArkToggleGroup } from '@ark-ui/react/toggle-group';
import {
  Children,
  type ComponentPropsWithRef,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { recipe as chipRecipe } from '../../generated/recipes/chip';
import { recipe as chipsRecipe } from '../../generated/recipes/chips';
import { type ResponsiveValue, useSamblSystem } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeRoot = createRoot('chips', ArkToggleGroup.Root, 'root', chipsRecipe);
const Items = createPart('chips', 'items', 'div');
const RecipeItem = createRoot('chip', ArkToggleGroup.Item, 'root', chipRecipe);
const ItemContent = createPart('chip', 'content', 'span');
const ItemFocusRing = createPart('chip', 'focus-ring', 'span');

type Intent = ResponsiveValue<'brand' | 'neutral'>;
type ItemProps = Omit<ComponentPropsWithRef<typeof RecipeItem>, 'intent'> & { intent?: Intent };
type ItemDefaults = Pick<ItemProps, Extract<keyof ItemProps, 'intent' | 'size'>>;
type GroupProps = ComponentPropsWithRef<typeof RecipeRoot>;
const GroupDefaults = createContext<ItemDefaults>({});

type ChipsRootProps = GroupProps & { intent?: Intent; layout?: 'wrap' | 'single-row' };

function inherited<Value extends ItemDefaults[keyof ItemDefaults]>(
  value: Value,
  allowed: readonly string[] | undefined,
): Value | undefined;
function inherited(
  value: ItemDefaults[keyof ItemDefaults],
  allowed: readonly string[] | undefined,
) {
  if (typeof value === 'string') return allowed?.includes(value) ? value : undefined;
  if (!value) return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => typeof item === 'string' && allowed?.includes(item)),
  );
}

function Root({
  layout = 'wrap',
  intent,
  size,
  children,
  multiple = false,
  value,
  defaultValue,
  onValueChange,
  ...props
}: ChipsRootProps) {
  // Ark retains every selected value when multiple changes. Keep the first one in single mode.
  const [local, setLocal] = useState(() => defaultValue ?? []);
  const current = value ?? local;
  const selectedValues = multiple || current.length <= 1 ? current : current.slice(0, 1);
  if (value === undefined && selectedValues !== local) setLocal(selectedValues);
  const previousMultiple = useRef(multiple);
  useEffect(() => {
    const reduced = previousMultiple.current && !multiple && value && value.length > 1;
    previousMultiple.current = multiple;
    if (reduced) onValueChange?.({ value: value.slice(0, 1) });
  }, [multiple, value, onValueChange]);
  const { recipes } = useSamblSystem();
  const itemAxes = (recipes.chip ?? chipRecipe).variantMap;
  const groupIntent = recipes.chips?.variantMap?.intent;
  const selected = intent ?? groupIntent?.find((value) => value === 'brand' || value === 'neutral');
  const hasItems =
    props.asChild ||
    Children.toArray(children).some((child) => isValidElement(child) && child.type === Items);
  return (
    <GroupDefaults.Provider
      value={{
        intent: inherited(
          selected,
          itemAxes?.intent?.filter((value) => value === 'brand' || value === 'neutral'),
        ),
        size: inherited(size, itemAxes?.size),
      }}
    >
      <RecipeRoot
        {...props}
        multiple={multiple}
        value={selectedValues}
        onValueChange={(details) => {
          if (value === undefined) setLocal(details.value);
          onValueChange?.(details);
        }}
        {...(groupIntent?.length ? { intent } : {})}
        size={size}
        data-layout={layout}
      >
        {hasItems ? children : <Items>{children}</Items>}
      </RecipeRoot>
    </GroupDefaults.Provider>
  );
}

function Item({ children, ...item }: ItemProps) {
  const defaults = useContext(GroupDefaults);
  const props = {
    ...item,
    intent: item.intent ?? defaults.intent,
    size: item.size ?? defaults.size,
  };
  if (props.asChild) return <RecipeItem {...props}>{children}</RecipeItem>;
  const hasContent = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === ItemContent,
  );
  return (
    <RecipeItem {...props}>
      {hasContent ? children : <ItemContent>{children}</ItemContent>}
      <ItemFocusRing aria-hidden="true" />
    </RecipeItem>
  );
}

export const Chips = {
  Root,
  Items,
  Item: Object.assign(Item, {
    Content: ItemContent,
    Label: createPart('chip', 'label', 'span'),
    Icon: createIconPart('chip'),
  }),
};
