import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { contractTokenVariable, tokenVariable } from '../internal/token-css';

describe('component CSS alias compaction', () => {
  it('follows uniform alias chains and nested mode wrappers, stopping at literal or dynamic sources', () => {
    const contract = createDefaultTokenContract();
    const root = contract.components.items.button.theme?.default?.base.root;
    if (!root) throw new Error('Missing starter button root');
    const prefix = 'components.items.button.theme.default.base.root';
    root.color = { type: 'color', value: '{core.palette.neutral.100}' };
    root['background-color'] = { type: 'color', value: `{${prefix}.color}` };
    root['border-color'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: {
          light: `{${prefix}.background-color}`,
          dark: `{${prefix}.background-color}`,
        },
      },
    };
    root['caret-color'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: {
          light: '{core.palette.neutral.100}',
          dark: '{core.palette.neutral.200}',
        },
      },
    };
    root.gap = { type: 'number', value: '{core.space.100} * 2' };

    expect(contractTokenVariable(contract, `${prefix}.border-color`)).toBe(
      tokenVariable('core.palette.neutral.100', 'colors'),
    );
    expect(contractTokenVariable(contract, `${prefix}.caret-color`)).toBe(
      tokenVariable(`${prefix}.caret-color`, 'colors'),
    );
    expect(contractTokenVariable(contract, `${prefix}.gap`)).toBe(
      tokenVariable(`${prefix}.gap`, 'spacing'),
    );
    expect(contractTokenVariable(contract, 'core.palette.neutral.100')).toBe(
      tokenVariable('core.palette.neutral.100', 'colors'),
    );

    root.color = { type: 'color', value: '#ABCDEF' };
    expect(contractTokenVariable(contract, `${prefix}.border-color`)).toBe(
      tokenVariable(`${prefix}.color`, 'colors'),
    );
    root['background-color'] = { type: 'color', value: '#FEDCBA' };
    expect(contractTokenVariable(contract, `${prefix}.border-color`)).toBe(
      tokenVariable(`${prefix}.background-color`, 'colors'),
    );
    root['border-color'] = { type: 'color', value: '#123456' };
    expect(contractTokenVariable(contract, `${prefix}.border-color`)).toBe(
      tokenVariable(`${prefix}.border-color`, 'colors'),
    );
  });

  it('keeps an original variable when an invalid alias cycle is encountered', () => {
    const contract = createDefaultTokenContract();
    const root = contract.components.items.button.theme?.default?.base.root;
    if (!root) throw new Error('Missing starter button root');
    const prefix = 'components.items.button.theme.default.base.root';
    root.color = { type: 'color', value: `{${prefix}.background-color}` };
    root['background-color'] = { type: 'color', value: `{${prefix}.color}` };
    expect(contractTokenVariable(contract, `${prefix}.color`)).toBe(
      tokenVariable(`${prefix}.color`, 'colors'),
    );
  });
});
