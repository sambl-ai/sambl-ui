import { Toast as ArkToast } from '@ark-ui/react/toast';
import { recipe as snackbarRecipe } from '../../generated/recipes/snackbar';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Snackbar = {
  Root: createRoot('snackbar', ArkToast.Root, 'root', snackbarRecipe),
  Content: createPart('snackbar', 'content', 'div'),
  MessageGroup: createPart('snackbar', 'message', 'div'),
  TextList: createPart('snackbar', 'text-list', 'div'),
  Message: createPart('snackbar', 'title', ArkToast.Title),
  Description: createPart('snackbar', 'description', ArkToast.Description),
  Actions: createPart('snackbar', 'actions', 'div'),
  ActionTrigger: createSamblElement(ArkToast.ActionTrigger),
  CloseTrigger: createPart('snackbar', 'close-trigger', ArkToast.CloseTrigger),
};
