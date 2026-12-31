import { recipe as linkRecipe } from '../../generated/recipes/link';
import { createRoot } from '../../system/recipe-parts';

export const Link = createRoot('link', 'a', 'root', linkRecipe);
