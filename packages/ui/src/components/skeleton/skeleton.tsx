import { recipe as skeletonRecipe } from '../../generated/recipes/skeleton';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Skeleton = {
  Root: createRoot('skeleton', 'span', 'root', skeletonRecipe),
  Surface: createPart('skeleton', 'surface', 'span'),
};
