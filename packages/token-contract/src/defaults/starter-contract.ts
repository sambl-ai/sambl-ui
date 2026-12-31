import type { TokenContractV1 } from '../contracts';
import starterContract from './starter-contract.json' with { type: 'json' };

const contract = starterContract as unknown as TokenContractV1;

export const createStarterTokenContract = (): TokenContractV1 => ({
  ...(JSON.parse(JSON.stringify(contract)) as TokenContractV1),
  service: {
    __needs_review: {
      boolean: { type: 'boolean', value: false },
      color: { type: 'color', value: '#FF00FF' },
      number: { type: 'number', value: 0 },
      string: { type: 'string', value: '__needs_review' },
    },
    defaults: {
      boolean: { type: 'boolean', value: false },
      color: { type: 'color', value: '#7C3AED' },
      number: { type: 'number', value: 0 },
      string: { type: 'string', value: '' },
    },
  },
});
