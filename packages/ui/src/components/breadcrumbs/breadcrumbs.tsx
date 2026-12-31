import { recipe as itemRecipe } from '../../generated/recipes/breadcrumb';
import { recipe as breadcrumbsRecipe } from '../../generated/recipes/breadcrumbs';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Breadcrumbs = {
  Root: createRoot('breadcrumbs', 'nav', null, breadcrumbsRecipe),
  List: createPart('breadcrumbs', 'items', 'ol'),
  Item: createRoot('breadcrumb', 'li', 'root', itemRecipe),
  Link: createPart('breadcrumb', 'content', 'a'),
  Current: createPart('breadcrumb', 'content', 'span'),
  ItemSeparator: createPart('breadcrumb', 'separator', 'span'),
};
