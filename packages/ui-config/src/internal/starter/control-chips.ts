import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiComponentConfig } from '../../types';
import { contractTokenVariable } from '../token-css';

export const chipsStructure = (contract?: TokenContractV1): UiComponentConfig => ({
  base: {
    root: {
      display: 'flex',
      alignItems: 'flex-start',
      flexWrap: 'wrap',
      '&[data-layout="single-row"]': { flexWrap: 'nowrap' },
    },
    items: {
      display: 'flex',
      alignItems: 'center',
      flex: '1 0 0',
      minWidth: 0,
      flexWrap: 'wrap',
      gap: contract && contractTokenVariable(contract, 'core.space.100'),
      '[data-sambl-root="chips"][data-layout="single-row"] &': { flexWrap: 'nowrap' },
    },
  },
});
