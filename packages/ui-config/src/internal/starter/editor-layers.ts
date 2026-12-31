import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiStyle } from '../../types';
import { contractTokenVariable } from '../token-css';

const guide = '& > [data-sambl-mask-guide]';

// Figma can draw the caret, placeholder and pending text on separate layers.
// Map their tokens onto the native editor and its optional visual hint.
export const editorSelectors = { placeholder: '&::placeholder', mask: guide };

export const editorSlots = { cursor: 'value', placeholder: 'value', mask: 'root' };

export const addonIcon = '& > :where(svg[width="1em"][height="1em"])';

export function maskLayout(contract?: TokenContractV1): UiStyle {
  const color =
    contract &&
    contractTokenVariable(
      contract,
      'components.shared.input.states.validation=valid|interaction=focus.mask.color',
    );
  return {
    '&:has(> [data-sambl-mask-guide])': { position: 'relative' },
    [guide]: {
      position: 'absolute',
      boxSizing: 'border-box',
      pointerEvents: 'none',
      userSelect: 'none',
      overflow: 'hidden',
      whiteSpace: 'pre',
      color: color ?? 'GrayText',
    },
  };
}
