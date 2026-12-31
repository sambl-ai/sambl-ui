import type { UiComponentConfig } from '../../types';
import { figmaTextFeatures } from './control-geometry';

const supportingText = {
  display: 'flex',
  alignItems: 'center',
  minWidth: 0,
  fontFeatureSettings: figmaTextFeatures,
} as const;

export const fieldShellStructure: UiComponentConfig = {
  typography: {
    label: 'semantic.typography.compact.250.default',
    helper: 'semantic.typography.compact.250.default',
    error: 'semantic.typography.compact.250.default',
  },
  base: {
    root: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' },
    label: supportingText,
    helper: supportingText,
    error: supportingText,
  },
};
