import { Drawer as ArkDrawer, useDrawerContext } from '@ark-ui/react/drawer';
import { Portal } from '@ark-ui/react/portal';
import { recipe as modalRecipe } from '../../generated/recipes/modal';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createOverlayParts, createOverlayTrigger } from '../overlay/internal/overlay-parts';

export const Modal = {
  Root: createRoot('modal', ArkDrawer.Root, null, modalRecipe),
  Trigger: createOverlayTrigger(ArkDrawer.Trigger, useDrawerContext),
  Portal,
  Backdrop: createPart('modal', 'backdrop', ArkDrawer.Backdrop),
  Positioner: createPart('modal', 'viewport', ArkDrawer.Positioner),
  Content: createPart('modal', 'surface', ArkDrawer.Content),
  ...createOverlayParts('modal'),
  Grabber: createSamblElement(ArkDrawer.Grabber),
  GrabberIndicator: createSamblElement(ArkDrawer.GrabberIndicator),
  Title: createPart('modal', 'title', ArkDrawer.Title),
  Description: createPart('modal', 'description', ArkDrawer.Description),
  CloseTrigger: createSamblElement(ArkDrawer.CloseTrigger),
};
