import { Dialog as ArkDialog, useDialogContext } from '@ark-ui/react/dialog';
import { Portal } from '@ark-ui/react/portal';
import { recipe as fullscreenRecipe } from '../../generated/recipes/fullscreen';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';
import { createOverlayParts, createOverlayTrigger } from '../overlay/internal/overlay-parts';

/** Native focus trapping, Escape dismissal and outside interaction come from Ark Dialog. */
export const Fullscreen = {
  Root: createRoot('fullscreen', ArkDialog.Root, null, fullscreenRecipe),
  Trigger: createOverlayTrigger(ArkDialog.Trigger, useDialogContext),
  Portal,
  Backdrop: createPart('fullscreen', 'backdrop', ArkDialog.Backdrop),
  Positioner: createPart('fullscreen', 'positioner', ArkDialog.Positioner),
  Content: createPart('fullscreen', 'surface', ArkDialog.Content),
  ...createOverlayParts('fullscreen'),
  Title: createPart('fullscreen', 'title', ArkDialog.Title),
  Description: createSamblElement(ArkDialog.Description),
  CloseTrigger: createPart('fullscreen', 'close', ArkDialog.CloseTrigger),
};
