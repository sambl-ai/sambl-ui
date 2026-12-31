import { describe, expect, it } from 'vitest';
import {
  createTokenValueResolver,
  expandTokenContractExtends,
  getTokenModeCollections,
  type TokenContractV1,
  validateTokenContract,
} from '..';

const contract = (): TokenContractV1 =>
  ({
    schemaVersion: 1,
    modeCollections: {
      platform: { modes: ['web', 'apple'] },
      theme: { modes: ['light', 'dark'] },
    },
    core: {
      palette: {},
      space: {
        small: { type: 'number', value: 4 },
        double: { type: 'number', value: '{core.space.small} * 2' },
        cycleA: { type: 'number', value: '{core.space.cycleB}' },
        cycleB: { type: 'number', value: '{core.space.cycleA}' },
      },
    },
    semantic: {
      color: {
        base: { type: 'color', value: '#123456' },
        faded: {
          type: 'color',
          value: { color: '{semantic.color.base}', alpha: '{core.opacity.half}' },
        },
        matrix: {
          type: 'modes',
          value: {
            collection: 'platform',
            valueType: 'modes',
            values: {
              web: {
                collection: 'theme',
                valueType: 'color',
                values: { light: '#ffffff', dark: '#000000' },
              },
              apple: {
                collection: 'theme',
                valueType: 'color',
                values: { light: '#eeeeee', dark: '#111111' },
              },
            },
          },
        },
        matrixAlias: { type: 'color', value: '{semantic.color.matrix}' },
      },
      transform: {
        type: 'transform',
        value: { scale: '{core.space.small}', 'translate-x': '4px' },
      },
      shadow: {
        type: 'box-shadow',
        value: { color: '{semantic.color.base}', 'blur-radius': '8px', inset: false },
      },
    },
    components: { items: {}, shared: {} },
  }) as unknown as TokenContractV1;

// The fixtures intentionally include math expressions and composite leaves independent of
// current Figma projection support; this API resolves their contract values for UI generation.
describe('token resolution', () => {
  it('resolves aliases, nested modes, fallback modes and numeric expressions', () => {
    const source = contract();
    const resolve = createTokenValueResolver(source);
    expect(resolve('core.space.double')).toEqual({ value: 8, issues: [] });
    expect(resolve('semantic.color.matrixAlias')).toEqual({ value: '#ffffff', issues: [] });
    expect(resolve('semantic.color.matrixAlias', { platform: 'apple', theme: 'dark' })).toEqual({
      value: '#111111',
      issues: [],
    });
    expect(getTokenModeCollections(source, 'semantic.color.matrixAlias')).toEqual([
      'platform',
      'theme',
    ]);
    expect(resolve('core.space.cycleA').issues).toEqual([
      expect.objectContaining({ code: 'CYCLE_DETECTED' }),
    ]);
  });

  it('resolves color alpha, transform and box shadow fields', () => {
    const source = contract();
    source.core.opacity = { half: { type: 'number', value: 0.5 } };
    const colors = source.semantic.color as Record<string, unknown>;
    colors.quarter = {
      type: 'color',
      value: { color: '{semantic.color.faded}', alpha: 0.5 },
    };
    const resolve = createTokenValueResolver(source);
    expect(resolve('semantic.color.faded')).toEqual({
      value: { color: '#123456', alpha: 0.5 },
      issues: [],
    });
    expect(resolve('semantic.color.quarter')).toEqual({
      value: { color: '#123456', alpha: 0.25 },
      issues: [],
    });
    expect(resolve('semantic.transform')).toEqual({
      value: { scale: 4, 'translate-x': '4px' },
      issues: [],
    });
    expect(resolve('semantic.shadow')).toEqual({
      value: { color: '#123456', 'blur-radius': '8px', inset: false },
      issues: [],
    });
    expect(getTokenModeCollections(source, 'semantic.color.faded')).toEqual([]);
  });

  it('expands extends as source aliases while respecting excludes and local overrides', () => {
    const source = contract();
    source.components.shared = {
      base: {
        layers: { frame: {} },
        size: {
          base: {
            frame: {
              height: { type: 'number', value: '{core.space.small}' },
              gap: { type: 'number', value: 2 },
              width: { type: 'number', value: 30 },
            },
          },
        },
      },
    };
    source.components.items.child = {
      layers: { frame: {} },
      size: {
        base: {
          extends: {
            path: '{components.shared.base.size.base}',
            exclude: ['frame.gap'],
          },
          frame: { width: { type: 'number', value: 50 } },
        },
      },
      theme: { default: { base: {} } },
    };
    const expanded = expandTokenContractExtends(source);
    expect(expanded.issues).toEqual([]);
    const base = expanded.contract.components.items.child.size.base as Record<string, unknown>;
    const frame = base.frame;
    expect(frame).toMatchObject({
      height: { type: 'number', value: '{components.shared.base.size.base.frame.height}' },
      width: { type: 'number', value: 50 },
    });
    expect(frame).not.toHaveProperty('gap');
    expect(source.components.items.child.size.base).toHaveProperty('extends');
    expect(
      createTokenValueResolver(expanded.contract)('components.items.child.size.base.frame.height'),
    ).toEqual({ value: 4, issues: [] });
  });

  it('reports missing and cyclic extends targets', () => {
    const source = contract();
    source.components.shared = {
      first: {
        layers: {},
        size: { base: { extends: { path: '{components.shared.second.size.base}' } } },
      },
      second: {
        layers: {},
        size: { base: { extends: { path: '{components.shared.first.size.base}' } } },
      },
      missing: {
        layers: {},
        size: { base: { extends: { path: '{components.shared.absent.size.base}' } } },
      },
    } as unknown as TokenContractV1['components']['shared'];
    const expanded = expandTokenContractExtends(source);
    expect(expanded.issues.some((item) => item.message.includes('Circular'))).toBe(true);
    expect(expanded.issues.some((item) => item.message.includes('missing'))).toBe(true);
  });

  it('rejects mixed nested mode terminal types before inheriting them', () => {
    const source = contract();
    const mixed = {
      type: 'modes' as const,
      value: {
        collection: 'theme' as const,
        valueType: 'modes' as const,
        values: {
          light: {
            collection: 'platform' as const,
            valueType: 'number' as const,
            values: { web: 1, apple: 2 },
          },
          dark: {
            collection: 'platform' as const,
            valueType: 'string' as const,
            values: { web: 'one', apple: 'two' },
          },
        },
      },
    };
    source.components.shared = {
      base: { layers: {}, size: { base: { root: { width: mixed } } } },
    } as unknown as TokenContractV1['components']['shared'];
    source.components.items.child = {
      layers: {},
      size: { base: { extends: { path: '{components.shared.base.size.base}' } } },
      theme: { default: { base: {} } },
    };
    expect(validateTokenContract(source).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'TYPE_MISMATCH',
          path: 'components.shared.base.size.base.root.width.value.values.dark.valueType',
        }),
      ]),
    );
    const expanded = expandTokenContractExtends(source);
    expect(expanded.issues).toEqual([
      expect.objectContaining({
        path: 'components.shared.base.size.base.root.width',
        message: expect.stringContaining('mixed or unresolved terminal types'),
      }),
    ]);
    expect(expanded.contract.components.items.child.size.base).not.toHaveProperty('root.width');
  });

  it('validates documented numeric expressions and rejects unsafe results', () => {
    const source: TokenContractV1 = {
      schemaVersion: 1,
      modeCollections: {},
      core: { palette: {}, space: { base: { type: 'number', value: 4 } } },
      semantic: {
        math: {
          doubled: { type: 'number', value: '{core.space.base} * 2' },
          alias: { type: 'number', value: '{semantic.math.doubled}' },
        },
      },
      components: { items: {} },
    };
    expect(validateTokenContract(source).valid).toBe(true);
    const math = source.semantic.math as Record<string, unknown>;
    math.doubled = { type: 'number', value: '{core.space.base} / 0' };
    expect(validateTokenContract(source).issues.some((item) => item.code === 'TYPE_MISMATCH')).toBe(
      true,
    );
    math.doubled = { type: 'number', value: '{core.space.missing} + 1' };
    expect(validateTokenContract(source).issues.some((item) => item.code === 'REF_NOT_FOUND')).toBe(
      true,
    );
    math.doubled = { type: 'number', value: '{semantic.math.other} + 1' };
    math.other = { type: 'number', value: '{semantic.math.doubled} + 1' };
    expect(
      validateTokenContract(source).issues.some((item) => item.code === 'CYCLE_DETECTED'),
    ).toBe(true);
    math.doubled = { type: 'number', value: '{semantic.math.label} + 1' };
    math.other = { type: 'number', value: 1 };
    math.label = { type: 'string', value: 'nope' };
    expect(validateTokenContract(source).issues.some((item) => item.code === 'TYPE_MISMATCH')).toBe(
      true,
    );
  });

  it('checks numeric expressions within each stored mode branch', () => {
    const source: TokenContractV1 = {
      schemaVersion: 1,
      modeCollections: { theme: { modes: ['light', 'dark'] } },
      core: { palette: {}, space: { base: { type: 'number', value: 4 } } },
      semantic: {
        math: {
          type: 'modes',
          value: {
            collection: 'theme',
            valueType: 'number',
            values: { light: '{core.space.base} * 2', dark: '{core.space.base} / 0' },
          },
        },
      },
      components: { items: {} },
    };
    expect(validateTokenContract(source).issues.some((item) => item.code === 'TYPE_MISMATCH')).toBe(
      true,
    );
    const math = source.semantic.math as Extract<
      TokenContractV1['semantic'][string],
      { type: 'modes' }
    >;
    math.value.values.dark = '{core.space.base} + 1';
    expect(validateTokenContract(source).valid).toBe(true);
  });
});
