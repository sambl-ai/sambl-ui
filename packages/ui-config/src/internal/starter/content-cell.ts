import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig } from '../../types';

export const createCellStructure = (
  _contract?: TokenContractV1,
): NonNullable<UiConfig['components']> => ({
  'shared-list': {
    base: {
      items: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%' },
    },
  },
  'shared-cell': {
    base: {
      root: {
        display: 'flex',
        alignItems: 'center',
        boxSizing: 'border-box',
        width: '100%',
        minWidth: 0,
      },
      content: {
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1 auto',
        minWidth: 0,
      },
    },
  },
  'shared-cell-addon': {
    base: { root: { display: 'inline-flex', alignItems: 'center', flexShrink: 0 } },
  },
});
