import { describe, expect, it } from 'vitest';
import { compileTokenContractPreview, createDefaultTokenContract, type TokenContractV1 } from '..';
import { resolveReferencedCollection } from '../compile/helpers';
import { isRecord } from '../internal/json';
import { collectTokenLeafEntries, extractReferencePath, isTokenLeaf } from '../internal/tokens';

const expandModeAliases = (contract: TokenContractV1, value: unknown): unknown => {
  if (Array.isArray(value)) return value.map((entry) => expandModeAliases(contract, entry));
  if (!isRecord(value)) return value;
  if (isTokenLeaf(value)) {
    const reference = extractReferencePath(value.value);
    if (!reference || !['color', 'number', 'string', 'boolean', 'timing'].includes(value.type)) {
      return value;
    }
    const collection = resolveReferencedCollection(contract, reference);
    const modes = contract.modeCollections[collection]?.modes;
    if (!modes) return value;
    return {
      ...value,
      type: 'modes',
      value: {
        collection,
        valueType: value.type,
        values: Object.fromEntries(modes.map((mode) => [mode, value.value])),
      },
    };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, expandModeAliases(contract, child)]),
  );
};

describe('compact starter aliases', () => {
  it('compiles short aliases exactly like their repeated mode projections', () => {
    const contract = createDefaultTokenContract();
    const expanded = expandModeAliases(contract, contract) as TokenContractV1;
    const compactPreview = compileTokenContractPreview({ contract });
    const expandedPreview = compileTokenContractPreview({ contract: expanded });
    expect(compactPreview.diagnostics).toEqual([]);
    expect(expandedPreview.diagnostics).toEqual([]);
    expect(compactPreview.plan.variablesPlan).toEqual(expandedPreview.plan.variablesPlan);
  });

  it('keeps repeated mode aliases only when their collection owns a distinct variable', () => {
    const contract = createDefaultTokenContract();
    const retained: string[] = [];
    for (const { path, token } of collectTokenLeafEntries(contract)) {
      if (token.type !== 'modes') continue;
      const values = Object.values(token.value.values);
      const reference = extractReferencePath(values[0]);
      if (!reference || values.some((value) => value !== values[0])) continue;
      expect(resolveReferencedCollection(contract, reference), path).not.toBe(
        token.value.collection,
      );
      retained.push(path);
    }
    expect(retained).toHaveLength(52);
  });
});
