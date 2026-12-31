import { recipe as semanticTextRecipe } from '../../generated/recipes/semantic-text';
import { createRoot } from '../../system/recipe-parts';

export const SemanticText = createRoot('semantic-text', 'div', 'root', semanticTextRecipe);
