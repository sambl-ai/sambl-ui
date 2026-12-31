import { Dialog as ArkDialog, useDialogContext } from '@ark-ui/react/dialog';
import { Portal } from '@ark-ui/react/portal';
import { recipe as popupRecipe } from '../../generated/recipes/popup';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createOverlayParts, createOverlayTrigger } from '../overlay/internal/overlay-parts';

export const Popup = {
  Root: createRoot('popup', ArkDialog.Root, null, popupRecipe),
  Trigger: createOverlayTrigger(ArkDialog.Trigger, useDialogContext),
  Portal,
  Backdrop: createPart('popup', 'backdrop', ArkDialog.Backdrop),
  Positioner: createPart('popup', 'viewport', ArkDialog.Positioner),
  Content: createPart('popup', 'surface', ArkDialog.Content),
  ...createOverlayParts('popup'),
  Title: createPart('popup', 'title', ArkDialog.Title),
  Description: createPart('popup', 'description', ArkDialog.Description),
  CloseTrigger: createSamblElement(ArkDialog.CloseTrigger),
};
