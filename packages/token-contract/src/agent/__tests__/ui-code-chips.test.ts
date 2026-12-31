import { expect, it } from 'vitest';
import { createDefaultTokenContract } from '../..';
import { createUiCodeReferenceSnapshot, getUiCodeComponent } from '..';

it.each([
  ['chip', 'intent', 'group', /brand or neutral/],
  ['chips', 'intent', 'group', /brand or neutral/],
  ['chips', 'layout', 'grid', /wrap or single-row/],
] as const)(
  'checks %s.%s before describing Chips through the public agent entry',
  (recipe, axis, value, reason) => {
    const contract = createDefaultTokenContract();
    const component = contract.components.items[recipe];
    component.dimensions = { ...component.dimensions, [axis]: [value] };
    expect(() => getUiCodeComponent(contract, 'chips', 'items')).toThrow(reason);
    expect(() => createUiCodeReferenceSnapshot(contract)).toThrow(reason);
    if (recipe === 'chip') {
      contract.components.items.chips.dimensions = { intent: ['brand'] };
      expect(() => getUiCodeComponent(contract, 'chips')).toThrow(reason);
    }
  },
);
