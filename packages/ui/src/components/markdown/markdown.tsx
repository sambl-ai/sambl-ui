import type { ComponentProps, ElementType } from 'react';
import { recipe as markdownRecipe } from '../../generated/recipes/markdown';
import type { SamblComponent } from '../../system';
import { createRoot } from '../../system/recipe-parts';
import type { RecipeVariants } from '../../system/system.types';

type MarkdownTag = NonNullable<RecipeVariants<'markdown'>['tag']>;

function createMarkdownElement<Element extends ElementType>(
  element: Element,
  defaultTag: MarkdownTag,
): SamblComponent<Element, RecipeVariants<'markdown'>> {
  const Root = createRoot('markdown', element, 'root', markdownRecipe);
  function MarkdownElement(props: ComponentProps<typeof Root>) {
    return <Root {...props} tag={props.tag ?? defaultTag} />;
  }
  return MarkdownElement as SamblComponent<Element, RecipeVariants<'markdown'>>;
}

export const Markdown = {
  Root: createRoot('markdown', 'div', 'root', markdownRecipe),
  Heading1: createMarkdownElement('h1', 'h1'),
  Heading2: createMarkdownElement('h2', 'h2'),
  Heading3: createMarkdownElement('h3', 'h3'),
  Heading4: createMarkdownElement('h4', 'h4'),
  Heading5: createMarkdownElement('h5', 'h5'),
  Paragraph: createMarkdownElement('p', 'paragraph'),
  Image: createMarkdownElement('img', 'image'),
};
