import { recipe as pimpleRecipe } from '../../generated/recipes/pimple';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Pimple = {
  Root: createRoot('pimple', 'span', 'root', pimpleRecipe),
  Label: createPart('pimple', 'label', 'span'),
};
