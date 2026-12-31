import { Progress as ArkProgress } from '@ark-ui/react/progress';
import { recipe as progressBarRecipe } from '../../generated/recipes/progress-bar';
import { createSamblElement } from '../../system';
import { createPart, createRoot } from '../../system/recipe-parts';

export const Progress = {
  Root: createRoot('progress-bar', ArkProgress.Root, null, progressBarRecipe),
  Label: createSamblElement(ArkProgress.Label),
  ValueText: createSamblElement(ArkProgress.ValueText),
  Track: createPart('progress-bar', 'root', ArkProgress.Track),
  Range: createPart('progress-bar', 'indicator', ArkProgress.Range),
};
