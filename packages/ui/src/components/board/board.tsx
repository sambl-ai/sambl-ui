import { recipe as boardRecipe } from '../../generated/recipes/board';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Board = {
  Root: createRoot('board', 'div', 'root', boardRecipe),
  Items: createPart('board', 'items', 'div'),
};
