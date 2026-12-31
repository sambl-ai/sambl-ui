import type { ComponentProps } from 'react';
import { recipe as sharedCellRecipe } from '../../generated/recipes/shared-cell';
import { recipe as addonRecipe } from '../../generated/recipes/shared-cell-addon';
import { useSlotClasses } from '../../system/recipe-context';
import { createPart, createRoot } from '../../system/recipe-parts';

const AddonRoot = createRoot('shared-cell-addon', 'div', 'root', addonRecipe);

function Addon(props: ComponentProps<typeof AddonRoot>) {
  const className = useSlotClasses('shared-cell', ['addon'], props.className);
  return <AddonRoot {...props} className={className} />;
}

/** Place Addon before or after Content to compose a shared Cell. */
export const Cell = {
  Root: createRoot('shared-cell', 'div', 'root', sharedCellRecipe),
  Content: createPart('shared-cell', 'content', 'div'),
  Addon: Addon as typeof AddonRoot,
};
