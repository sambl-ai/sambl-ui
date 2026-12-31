import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiComponentConfig } from '../../types';
import { figmaTextFeatures, inputStates, nativeInput } from './control-geometry';
import { controlTypography } from './control-typography';
import { editorSelectors, editorSlots, maskLayout } from './editor-layers';

export function textareaStructure(contract?: TokenContractV1): UiComponentConfig {
  return {
    slots: editorSlots,
    layerSelectors: editorSelectors,
    stateSelectors: inputStates,
    typography: { value: controlTypography(contract, 'textarea', 'default') },
    base: {
      root: {
        ...maskLayout(contract),
        display: 'flex',
        alignItems: 'center',
        boxSizing: 'border-box',
        borderStyle: 'solid',
        width: '100%',
        '&:has([data-sambl-addon])': { alignItems: 'flex-start' },
      },
      value: {
        ...nativeInput,
        display: 'block',
        boxSizing: 'border-box',
        flex: 1,
        padding: 0,
        resize: 'none',
        fontFeatureSettings: figmaTextFeatures,
      },
    },
  };
}
