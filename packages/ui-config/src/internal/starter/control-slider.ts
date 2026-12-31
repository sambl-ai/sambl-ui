import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiComponentConfig } from '../../types';
import { contractTokenVariable } from '../token-css';

import { interactiveControl } from './control-geometry';
export function sliderStructure(contract?: TokenContractV1): UiComponentConfig {
  return {
    base: {
      root: { ...interactiveControl, display: 'block', width: '100%' },
      control: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: '100%',
        height: contract
          ? contractTokenVariable(contract, 'components.items.slider.size.base.knob.size')
          : '20px',
        touchAction: 'none',
      },
      track: {
        position: 'relative',
        width: '100%',
        overflow: 'hidden',
        height: contract
          ? contractTokenVariable(contract, 'components.items.slider.size.base.track.height')
          : '4px',
        borderRadius: contract ? contractTokenVariable(contract, 'core.radius.999') : undefined,
      },
      indicator: {
        position: 'absolute',
        insetBlock: 0,
        borderRadius: contract ? contractTokenVariable(contract, 'core.radius.999') : undefined,
      },
      knob: {
        position: 'absolute',
        display: 'block',
        top: '50%',
        translate: '0 -50%',
      },
    },
  };
}
