import { describe, expect, it } from 'vitest';
import {
  createComponentTokenResolver,
  createDefaultTokenContract,
  migrateTokenContractComponentSizes,
  type TokenContractV1,
  validateTokenContract,
} from '..';

const countLeaves = (value: unknown): number => {
  if (typeof value !== 'object' || value === null) return 0;
  if ('type' in value && 'value' in value) return 1;
  return Object.values(value).reduce<number>((sum, child) => sum + countLeaves(child), 0);
};

describe('component size migration', () => {
  it('moves starter sizes and mode defaults without losing token leaves', () => {
    const source = createDefaultTokenContract();
    const result = migrateTokenContractComponentSizes(source);
    expect(result.pathMap).toEqual({});
    expect(countLeaves(result.contract)).toBe(countLeaves(source));
    expect(validateTokenContract(result.contract).valid).toBe(true);
    expect(result.contract.modeCollections.theme).toEqual({ modes: ['light', 'dark'] });
  });

  it('migrates single, named and mixed size trees, references and metadata idempotently', () => {
    const source: TokenContractV1 = {
      schemaVersion: 1,
      modeCollections: { theme: { modes: ['light', 'dark'], defaultMode: 'dark' } },
      core: { palette: {} },
      semantic: { sample: { type: 'number', value: '{components.items.single.size.root.gap}' } },
      metadata: {
        figmaVariableScopes: { 'components.items.single.size.root.gap': ['GAP'] },
      },
      components: {
        items: {
          single: {
            layers: { root: {} },
            size: { root: { gap: { type: 'number', value: 4 } } },
            theme: { default: { base: {} } },
          },
          named: {
            layers: { root: {} },
            size: { '400': { root: { height: { type: 'number', value: 40 } } } },
            theme: { default: { base: {} } },
          },
        },
        shared: {
          mixed: {
            layers: { root: {} },
            size: {
              '400': { addon: { wrapper: { height: { type: 'number', value: 40 } } } },
              '500': { addon: { wrapper: { height: { type: 'number', value: 50 } } } },
              root: { gap: { sm: { type: 'number', value: 4 } } },
            },
            theme: { default: { base: {} } },
          },
        },
      },
    } as unknown as TokenContractV1;
    const before = countLeaves(source);
    const migrated = migrateTokenContractComponentSizes(source);
    expect(countLeaves(migrated.contract)).toBe(before);
    expect(migrated.contract.modeCollections.theme).toEqual({ modes: ['dark', 'light'] });
    expect(migrated.pathMap).toMatchObject({
      'components.items.single.size.root.gap': 'components.items.single.size.base.root.gap',
      'components.items.named.size.400.root.height': 'components.items.named.size.base.root.height',
      'components.shared.mixed.size.400.addon.wrapper.height':
        'components.shared.mixed.size.400.addon-wrapper.height',
      'components.shared.mixed.size.root.gap.sm':
        'components.shared.mixed.theme.default.base.root.gap-sm',
    });
    expect(migrated.contract.semantic.sample).toEqual({
      type: 'number',
      value: '{components.items.single.size.base.root.gap}',
    });
    expect(migrated.contract.metadata).toBeUndefined();
    const repeated = migrateTokenContractComponentSizes(migrated.contract);
    expect(repeated.pathMap).toEqual({});
    expect(repeated.contract).toEqual(migrated.contract);
  });

  it('rejects flattening collisions without overwriting either value', () => {
    const source = createDefaultTokenContract();
    const component = source.components.items.popup;
    component.size = {
      root: {
        'gap-sm': { type: 'number', value: 1 },
        gap: { sm: { type: 'number', value: 2 } },
      },
    } as TokenContractV1['components']['items'][string]['size'];
    expect(() => migrateTokenContractComponentSizes(source)).toThrow(/collision/);
  });

  it('falls back to the first mode when a legacy default is not in the collection', () => {
    const source = createDefaultTokenContract();
    const legacyTheme = source.modeCollections.theme as unknown as Record<string, unknown>;
    legacyTheme.defaultMode = 'missing';
    const migrated = migrateTokenContractComponentSizes(source);
    expect(migrated.contract.modeCollections.theme).toEqual({ modes: ['light', 'dark'] });
  });

  it('leaves canonical string sizes named root and content unchanged', () => {
    const source = createDefaultTokenContract();
    source.components.items.popup.size = {
      root: { frame: { width: { type: 'number', value: 10 } } },
      content: { frame: { width: { type: 'number', value: 20 } } },
    };
    const result = migrateTokenContractComponentSizes(source);
    expect(result.pathMap).toEqual({});
    expect(result.contract.components.items.popup.size).toEqual(source.components.items.popup.size);
  });

  it('preserves a size branch extends reference', () => {
    const source = createDefaultTokenContract();
    source.components.items.popup.size = {
      md: {
        extends: { path: '{components.items.popup.size.md.root}' },
        root: { gap: { type: 'number', value: 4 } },
      },
    };
    const result = migrateTokenContractComponentSizes(source);
    expect(result.contract.components.items.popup.size.base).toMatchObject({
      extends: {
        path: '{components.items.popup.size.base.root}',
      },
    });
  });

  it('creates a base recipe for a shared component with no theme', () => {
    const source = createDefaultTokenContract();
    source.components.shared ??= {};
    source.components.shared.optional = {
      layers: { root: {} },
      size: {
        '400': { root: { height: { type: 'number', value: 40 } } },
        '500': { root: { height: { type: 'number', value: 50 } } },
        root: { gap: { type: 'number', value: 4 } },
      },
    };
    const migrated = migrateTokenContractComponentSizes(source);
    expect(migrated.contract.components.shared?.optional?.theme?.default?.base.root?.gap).toEqual({
      type: 'number',
      value: 4,
    });
    expect(
      createComponentTokenResolver(migrated.contract)('optional', { size: '400' }, 'shared').layers
        .root,
    ).toMatchObject({ gap: { type: 'number', value: 4 }, height: { type: 'number', value: 40 } });
  });

  it('keeps existing theme selection and copies common values without overwriting recipes', () => {
    const source = createDefaultTokenContract();
    source.components.shared ??= {};
    source.components.shared.optional = {
      layers: { root: {} },
      size: {
        '400': { root: { height: { type: 'number', value: 40 } } },
        '500': { root: { height: { type: 'number', value: 50 } } },
        root: { gap: { type: 'number', value: 4 } },
      },
      theme: {
        brand: { base: { root: { color: { type: 'color', value: '#abcdef' } } } },
        neutral: { base: {} },
      },
    };
    const migrated = migrateTokenContractComponentSizes(source);
    const component = migrated.contract.components.shared?.optional;
    expect(Object.keys(component?.theme ?? {})).toEqual(['brand', 'neutral']);
    expect(component?.theme?.brand?.base.root?.color).toEqual({ type: 'color', value: '#abcdef' });
    expect(component?.theme?.brand?.base.root?.gap).toEqual({ type: 'number', value: 4 });
    expect(component?.theme?.neutral?.base.root?.gap).toEqual({ type: 'number', value: 4 });
    expect(
      createComponentTokenResolver(migrated.contract)('optional', { size: '400' }, 'shared').layers
        .root?.color,
    ).toEqual({ type: 'color', value: '#abcdef' });
  });

  it('rejects mixed common and named size values that would change merge priority', () => {
    const source = createDefaultTokenContract();
    source.components.shared ??= {};
    source.components.shared.optional = {
      layers: { root: {} },
      size: {
        '400': { root: { gap: { type: 'number', value: 10 } } },
        '500': { root: { gap: { type: 'number', value: 20 } } },
        root: { gap: { type: 'number', value: 4 } },
      },
    };
    expect(() => migrateTokenContractComponentSizes(source)).toThrow(/overlap/);
  });
});
