import { Tabs as ArkTabs } from '@ark-ui/react/tabs';
import type { ComponentPropsWithRef } from 'react';
import { recipe as tabRecipe } from '../../generated/recipes/tab';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

const RecipeTrigger = createPart('tab', 'root', ArkTabs.Trigger);
const LocalIndicator = createPart('tab', 'indicator', 'span');
const TriggerContent = createPart('tab', 'content', 'span');
const TriggerFocusRing = createPart('tab', 'focus-ring', 'span');

function Trigger({ children, ...props }: ComponentPropsWithRef<typeof RecipeTrigger>) {
  if (props.asChild) return <RecipeTrigger {...props}>{children}</RecipeTrigger>;
  return (
    <RecipeTrigger {...props}>
      <TriggerContent>
        {children}
        <TriggerFocusRing aria-hidden="true" />
      </TriggerContent>
      <LocalIndicator aria-hidden="true" data-sambl-tab-indicator="" />
    </RecipeTrigger>
  );
}

export const Tabs = {
  Root: createRoot('tab', ArkTabs.Root, 'container', tabRecipe),
  List: createPart('tab', 'list', ArkTabs.List),
  Trigger: Trigger as typeof RecipeTrigger,
  TriggerContent,
  TriggerLabel: createPart('tab', 'label', 'span'),
  TriggerIcon: createIconPart('tab'),
  Indicator: createPart('tab', 'indicator', ArkTabs.Indicator),
  TriggerIndicator: LocalIndicator,
  Separator: createPart('tab', 'separator', 'span'),
  Content: createSamblElement(ArkTabs.Content),
};
