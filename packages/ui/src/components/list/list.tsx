import { recipe as itemRecipe } from '../../generated/recipes/list-item';
import { recipe as sharedListRecipe } from '../../generated/recipes/shared-list';
import { createPart, createRoot } from '../../system/recipe-parts';

const RecipeRoot = createRoot('shared-list', 'ul', 'items', sharedListRecipe);

function Root(props: ComponentProps<typeof RecipeRoot>) {
  return <RecipeRoot role="list" {...props} />;
}

export const List = {
  Root: Root as typeof RecipeRoot,
  Item: Object.assign(createRoot('list-item', 'li', 'root', itemRecipe), {
    TitleContent: createPart('list-item', 'title-content', 'div'),
    Title: createPart('list-item', 'title', 'span'),
    ValueContent: createPart('list-item', 'value-content', 'div'),
    Value: createPart('list-item', 'value', 'span'),
  }),
};

import type { ComponentProps } from 'react';
