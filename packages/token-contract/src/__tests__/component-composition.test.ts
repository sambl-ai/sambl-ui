import { describe, expect, it } from 'vitest';
import {
  createComponentTokenResolver,
  expandTokenContractExtends,
  parseComponentLayerReference,
  type TokenContractV1,
  validateTokenContract,
} from '..';

const fixture = (): TokenContractV1 => ({
  schemaVersion: 1,
  core: { palette: {} },
  semantic: {},
  modeCollections: {},
  components: {
    items: {
      group: {
        layers: { root: {}, item: { extends: '{components.items.segment}' } },
        size: {
          sm: { root: { gap: { type: 'number', value: 4 } } },
          lg: { root: { gap: { type: 'number', value: 8 } } },
        },
        theme: { default: { base: { item: { opacity: { type: 'number', value: 0.8 } } } } },
      },
      segment: {
        layers: { root: {}, content: {} },
        size: {
          sm: { root: { height: { type: 'number', value: 24 } } },
          lg: { root: { height: { type: 'number', value: 40 } } },
        },
        theme: { default: { base: { content: { color: { type: 'color', value: '#ff0000' } } } } },
      },
    },
  },
});

describe('component layer composition', () => {
  it('accepts canonical braced references and legacy bare references', () => {
    expect(parseComponentLayerReference('{components.shared.cell-addon}')).toBe(
      'components.shared.cell-addon',
    );
    const source = fixture();
    const group = source.components.items.group;
    if (!group) throw new Error('Missing fixture');
    const canonical = createComponentTokenResolver(source)('group', { size: 'lg' });
    group.layers.item = { extends: 'components.items.segment' };
    expect(createComponentTokenResolver(source)('group', { size: 'lg' })).toEqual(canonical);
    for (const invalid of [
      '{components.items.segment',
      'components.items.segment}',
      '{components.items.segment.size}',
      '{{components.items.segment}}',
    ]) {
      expect(parseComponentLayerReference(invalid)).toBeUndefined();
    }
  });

  it('preserves links during object extends expansion without copying child tokens', () => {
    const source = fixture();
    const expanded = expandTokenContractExtends(source);
    expect(expanded.issues).toEqual([]);
    expect(expanded.contract).toEqual(source);
    expect(validateTokenContract(source).valid).toBe(true);
  });

  it('resolves the full child anatomy, shared size and local root overrides', () => {
    const contract = fixture();
    const result = createComponentTokenResolver(contract)('group', { size: 'lg' });
    expect(result.issues).toEqual([]);
    expect(result.layers).toEqual({
      root: { gap: { type: 'number', value: 8 } },
      item: { height: { type: 'number', value: 40 }, opacity: { type: 'number', value: 0.8 } },
      'item.content': { color: { type: 'color', value: '#ff0000' } },
    });
    expect(contract.components.items.group?.size.lg).toEqual({
      root: { gap: { type: 'number', value: 8 } },
    });
  });

  it('rejects a missing child and sub-object targets', () => {
    const contract = fixture();
    const group = contract.components.items.group;
    if (!group) throw new Error('Missing fixture');
    group.layers.item = { extends: 'components.items.missing' };
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({ code: 'REF_NOT_FOUND' }),
    );
    group.layers.item = { extends: 'components.items.segment.size' };
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({ code: 'EXTENDS_INVALID' }),
    );
  });

  it('does not return partial parent styles when a composed child is invalid', () => {
    const contract = fixture();
    const segment = contract.components.items.segment;
    if (!segment) throw new Error('Missing fixture');
    segment.layers.missing = { extends: 'components.items.missing' };

    const result = createComponentTokenResolver(contract)('group', { size: 'lg' });
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'REF_NOT_FOUND',
        path: 'components.items.segment.layers.missing.extends',
      }),
    );
    expect(result.layers).toEqual({});
    expect(result.matchedRulePaths).toEqual([]);
  });

  it('detects indirect cycles without hanging the resolver', () => {
    const contract = fixture();
    const segment = contract.components.items.segment;
    if (!segment) throw new Error('Missing fixture');
    segment.layers.group = { extends: 'components.items.group' };
    expect(validateTokenContract(contract).issues).toContainEqual(
      expect.objectContaining({ code: 'CYCLE_DETECTED' }),
    );
    expect(createComponentTokenResolver(contract)('group').issues).toContainEqual(
      expect.objectContaining({ code: 'CYCLE_DETECTED' }),
    );
  });
});
