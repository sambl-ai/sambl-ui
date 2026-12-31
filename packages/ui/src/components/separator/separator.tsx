import type { ComponentProps } from 'react';
import { recipe as separatorRecipe } from '../../generated/recipes/separator';
import { createRoot } from '../../system/recipe-parts';

const BaseRoot = createRoot('separator', 'hr', 'root', separatorRecipe);

export function Separator({
  direction = 'horizontal',
  ...props
}: Omit<ComponentProps<typeof BaseRoot>, 'direction'> & {
  direction?: 'horizontal' | 'vertical';
}) {
  return <BaseRoot {...props} aria-orientation={direction} data-direction={direction} />;
}
