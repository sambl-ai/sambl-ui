import { Accordion as ArkAccordion } from '@ark-ui/react/accordion';
import { recipe as accordionRecipe } from '../../generated/recipes/accordion';
import { recipe as indicatorRecipe } from '../../generated/recipes/accordion-button';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createIconPart } from '../icon/internal/create-icon-part';

export const Accordion = {
  Root: createRoot('accordion', ArkAccordion.Root, null, accordionRecipe),
  Item: createSamblElement(ArkAccordion.Item),
  ItemTrigger: createPart('accordion', 'header', ArkAccordion.ItemTrigger),
  ItemIndicator: createSamblElement(ArkAccordion.ItemIndicator),
  ItemContent: createPart('accordion', 'content', ArkAccordion.ItemContent),
  IndicatorButton: createRoot('accordion-button', 'span', 'root', indicatorRecipe),
  IndicatorIcon: createIconPart('accordion-button'),
};
