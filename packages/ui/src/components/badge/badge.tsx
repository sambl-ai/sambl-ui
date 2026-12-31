import { recipe as badgeRecipe } from '../../generated/recipes/badge';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

export const Badge = {
  Root: createRoot('badge', 'span', 'root', badgeRecipe),
  Content: createPart('badge', 'content', 'span'),
  Label: createPart('badge', ['content', 'label'], 'span'),
  Icon: createIconPart('badge'),
};
