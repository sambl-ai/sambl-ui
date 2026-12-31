import { Portal } from '@ark-ui/react/portal';
import { Tooltip as ArkTooltip } from '@ark-ui/react/tooltip';
import type { ComponentProps } from 'react';
import { recipe as tooltipRecipe } from '../../generated/recipes/tooltip';
import { recipe as panelRecipe } from '../../generated/recipes/tooltip-content';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

const RecipeRoot = createRoot('tooltip', ArkTooltip.Root, null, tooltipRecipe);
const edgeFallbacks = {
  'right-start': ['top-end', 'bottom-end', 'left-start'],
  'left-start': ['top-start', 'bottom-start', 'right-start'],
  'right-end': ['bottom-end', 'top-end', 'left-end'],
  'left-end': ['bottom-start', 'top-start', 'right-end'],
} as const;
function Root({ positioning, ...props }: ComponentProps<typeof RecipeRoot>) {
  const placement = positioning?.placement;
  if (positioning?.flip !== undefined || !placement || !(placement in edgeFallbacks))
    return <RecipeRoot {...props} positioning={positioning} />;
  return (
    <RecipeRoot
      {...props}
      positioning={{
        // A trigger flush with the viewport still fits an aligned vertical fallback.
        overflowPadding: 0,
        ...positioning,
        flip: [...edgeFallbacks[placement as keyof typeof edgeFallbacks]],
      }}
    />
  );
}

export const Tooltip = {
  Root: Root as typeof RecipeRoot,
  Trigger: createSamblElement(ArkTooltip.Trigger),
  Portal,
  Positioner: createSamblElement(ArkTooltip.Positioner),
  Content: createPart('tooltip', 'surface', ArkTooltip.Content),
  Arrow: createSamblElement(ArkTooltip.Arrow),
  ArrowTip: createSamblElement(ArkTooltip.ArrowTip),
  Panel: createRoot('tooltip-content', 'div', 'root', panelRecipe),
  Text: createPart('tooltip-content', 'content', 'span'),
  Compensation: createPart('tooltip-content', 'compensation', 'span'),
};
