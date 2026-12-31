import type { ComponentProps } from 'react';
import { recipe as tabBarRecipe } from '../../generated/recipes/tab-bar';
import { recipe as groupRecipe } from '../../generated/recipes/tab-bar-group';
import { recipe as itemRecipe } from '../../generated/recipes/tab-bar-item';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const ItemRoot = createRoot('tab-bar-item', 'a', 'root', itemRecipe);
function Item({
  selected = false,
  ...props
}: ComponentProps<typeof ItemRoot> & { selected?: boolean }) {
  return (
    <ItemRoot
      {...props}
      aria-current={selected ? 'page' : props['aria-current']}
      data-state={selected ? 'selected' : 'unselected'}
    />
  );
}
export const TabBar = {
  Root: createRoot('tab-bar', 'nav', 'root', tabBarRecipe),
  Groups: createPart('tab-bar', 'groups', 'div'),
  Group: createRoot('tab-bar-group', 'div', 'root', groupRecipe),
  Items: createPart('tab-bar-group', 'items', 'div'),
  Item,
  ItemContent: createPart('tab-bar-item', 'content', 'span'),
  ItemIcon: createIconPart('tab-bar-item'),
};
