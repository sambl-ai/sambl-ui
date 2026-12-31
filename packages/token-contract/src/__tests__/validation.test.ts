import { describe, expect, it } from 'vitest';
import type { TokenLeaf } from '../contracts';
import { createDefaultTokenContract } from '../defaults';
import { validateTokenContract } from '../validation';

describe('token contract validation', () => {
  it('accepts the complete typed starter contract', () => {
    expect(validateTokenContract(createDefaultTokenContract()).valid).toBe(true);
  });

  it('rejects a recursive mode collection that repeats itself', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette.neutral['100'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'modes',
        values: {
          dark: {
            collection: 'theme',
            valueType: 'color',
            values: { dark: '#000000', light: '#ffffff' },
          },
          light: {
            collection: 'theme',
            valueType: 'color',
            values: { dark: '#000000', light: '#ffffff' },
          },
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: expect.stringContaining('cannot repeat collection theme'),
        }),
      ]),
    );
  });

  it('rejects references outside semantic and components', () => {
    const contract = createDefaultTokenContract();
    contract.core.space = {
      ...contract.core.space,
      '100': { type: 'number', value: '{core.size.400}' },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'core.space.100',
          message: 'Core tokens cannot reference other tokens',
        }),
      ]),
    );
  });

  it('rejects semantic references to component tokens', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      invalid: {
        type: 'color',
        value: '{components.items.button.theme.default.base.frame.background-color}',
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: expect.stringContaining('outside the allowed dependency scope'),
        }),
      ]),
    );
  });

  it('rejects core typography references back to semantic typography', () => {
    const contract = createDefaultTokenContract();
    const fontFamily = contract.core.typography?.['font-family'] as Record<string, TokenLeaf>;
    contract.core.typography = {
      ...contract.core.typography,
      'font-family': {
        ...fontFamily,
        invalid: {
          type: 'string',
          value: '{semantic.typography.display.350.default.font-family}',
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Core tokens cannot reference other tokens',
          path: 'core.typography.font-family.invalid',
        }),
      ]),
    );
  });

  it('keeps typography references directed from atomic core tokens to semantic presets', () => {
    const contract = createDefaultTokenContract();
    const typography = contract.semantic.typography as Record<string, unknown>;
    const display = typography.display as Record<string, unknown>;
    const size = display['350'] as Record<string, unknown>;
    const style = size.default as Record<string, unknown>;
    style['font-size'] = { type: 'number', value: '{core.size.400}' };
    const fontFamily = contract.core.typography?.['font-family'] as Record<string, TokenLeaf>;
    contract.core.typography = {
      ...contract.core.typography,
      'font-family': {
        ...fontFamily,
        invalidModes: {
          type: 'modes',
          value: {
            collection: 'size-class',
            valueType: 'string',
            values: { lg: 'Geist', md: 'Geist', sm: 'Geist', xl: 'Geist' },
          },
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: expect.stringContaining('outside the allowed dependency scope'),
          path: 'semantic.typography.display.350.default.font-size',
        }),
        expect.objectContaining({
          message: 'Only core.palette can use modes values',
          path: 'core.typography.font-family.invalidModes',
        }),
      ]),
    );
  });

  it('enforces normalized core opacity and alpha references', () => {
    const contract = createDefaultTokenContract();
    contract.core.opacity = {
      ...contract.core.opacity,
      invalid: { type: 'number', value: 1.1 },
    };
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      invalidAlpha: {
        type: 'color',
        value: { alpha: '{core.size.400}', color: '#000000' },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Core opacity tokens must be between 0 and 1',
          path: 'core.opacity.invalid',
        }),
        expect.objectContaining({
          message: 'Color alpha references must target core.opacity tokens',
          path: 'semantic.colors.invalidAlpha.value.alpha',
        }),
      ]),
    );
  });

  it('validates color literal formats', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      hsl: {
        type: 'color',
        value: 'hsl(0deg 37.08% 34.9%)',
      },
      invalid: {
        type: 'color',
        value: '#C1C1not-a-colorC1',
      },
      rgb: {
        type: 'color',
        value: 'rgb(122, 56, 56)',
      },
    };
    contract.core.palette.neutral['150'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: {
          dark: 'rgb(10 20 30 / 50%)',
          light: 'hsl(0 0 101%)',
        },
      },
    };

    const validation = validateTokenContract(contract);

    expect(validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Color token must be HEX, RGB, HSL or a token reference',
          path: 'semantic.colors.invalid',
        }),
        expect.objectContaining({
          message: 'Color mode value must be HEX, RGB, HSL or a token reference',
          path: 'core.palette.neutral.150.value.values.light',
        }),
      ]),
    );
    expect(validation.issues.some((issue) => issue.path === 'semantic.colors.rgb')).toBe(false);
    expect(validation.issues.some((issue) => issue.path === 'semantic.colors.hsl')).toBe(false);
  });

  it('validates color alpha objects inside modes values', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      invalidModeAlpha: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: {
              alpha: 2,
              color: '{core.palette.neutral.100}',
            },
            light: {
              alpha: '{core.size.400}',
              color: '#bad-color',
            },
          },
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Color mode value must be HEX, RGB, HSL or a token reference',
          path: 'semantic.colors.invalidModeAlpha.value.values.light.color',
        }),
        expect.objectContaining({
          message: 'Color mode alpha must be between 0 and 1',
          path: 'semantic.colors.invalidModeAlpha.value.values.dark.alpha',
        }),
        expect.objectContaining({
          message: 'Color mode alpha references must target core.opacity tokens',
          path: 'semantic.colors.invalidModeAlpha.value.values.light.alpha',
        }),
      ]),
    );
  });

  it('accepts aliases between color variables in the same mode collection', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      matrix: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '#000000',
            light: '#ffffff',
          },
        },
      },
      matrixConsumer: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '{semantic.colors.matrix}',
            light: '#ffffff',
          },
        },
      },
    };

    const validation = validateTokenContract(contract);

    expect(validation.issues).toEqual([]);
  });

  it('accepts chained aliases that resolve to color variables in the same mode collection', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      matrix: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '#000000',
            light: '#ffffff',
          },
        },
      },
      matrixAlias: {
        type: 'color',
        value: '{semantic.colors.matrix}',
      },
      matrixConsumer: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '{semantic.colors.matrixAlias}',
            light: '#ffffff',
          },
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual([]);
  });

  it('marks only the unresolved mode when a linked source has no value', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette['brand-extra']['100'] = {
      type: 'modes',
      value: { collection: 'theme', valueType: 'color', values: { light: '', dark: '#112233' } },
    };
    contract.semantic['mode-consumer'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: {
          light: '{core.palette.brand-extra.100}',
          dark: '{core.palette.brand-extra.100}',
        },
      },
    };

    const validation = validateTokenContract(contract);

    expect(validation.valid).toBe(false);
    expect(validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'REF_NOT_FOUND',
          message:
            'Referenced source core.palette.brand-extra.100 has no resolved color value for theme.light',
          path: 'semantic.mode-consumer.value.values.light',
        }),
      ]),
    );
    expect(
      validation.issues.some(
        (issue) =>
          issue.path === 'semantic.mode-consumer.value.values.dark' &&
          issue.code === 'REF_NOT_FOUND',
      ),
    ).toBe(false);
  });

  it('rejects a per-mode alias to a variable from another collection', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      invalidModeAlias: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '{semantic.collection-name.size-class}',
            light: '#ffffff',
          },
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Mode reference collection size-class must match theme',
          path: 'semantic.colors.invalidModeAlias.value.values.dark',
        }),
      ]),
    );
  });

  it('does not resolve a theme branch through an arbitrary size-class mode', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette.absinthe['400'] = {
      type: 'modes',
      value: {
        collection: 'size-class',
        valueType: 'color',
        values: { lg: '#444444', md: '#333333', sm: '#222222', xl: '#555555' },
      },
    };
    contract.semantic['mode-consumer'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { light: '#ffffff', dark: '{core.palette.absinthe.400}' },
      },
    };
    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Mode reference collection size-class must match theme',
          path: 'semantic.mode-consumer.value.values.dark',
        }),
      ]),
    );
  });

  it('reports unresolved branches when a referenced modes token loses a value', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette.absinthe['500'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { dark: '#111111', light: '' },
      },
    };
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      reviewModes: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '{core.palette.absinthe.500}',
            light: '{core.palette.absinthe.500}',
          },
        },
      },
    };

    const issues = validateTokenContract(contract).issues;
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'REF_NOT_FOUND',
          message:
            'Referenced source core.palette.absinthe.500 has no resolved color value for theme.light',
          path: 'semantic.colors.reviewModes.value.values.light',
        }),
      ]),
    );
    expect(
      issues.some(
        (issue) =>
          issue.code === 'REF_NOT_FOUND' &&
          issue.path === 'semantic.colors.reviewModes.value.values.dark' &&
          issue.message.includes('core.palette.absinthe.500') &&
          issue.message.endsWith('theme.dark'),
      ),
    ).toBe(false);
  });

  it('validates timing literals, modes and reference targets', () => {
    const contract = createDefaultTokenContract();
    contract.core.timing = {
      fast: {
        type: 'timing',
        value: 120,
      },
      invalid: {
        type: 'timing',
        value: -1,
      },
    };
    contract.semantic.motion = {
      adaptive: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'timing',
          values: {
            dark: Number.NaN,
            light: 160,
          },
        },
      },
      mismatch: {
        type: 'timing',
        value: '{core.space.400}',
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Timing token must be non-negative',
          path: 'core.timing.invalid',
        }),
        expect.objectContaining({
          message: 'Timing mode value must be a non-negative finite number or reference',
          path: 'semantic.motion.adaptive.value.values.dark',
        }),
        expect.objectContaining({
          message: 'Reference core.space.400 resolves to number, expected timing',
          path: 'semantic.motion.mismatch',
        }),
      ]),
    );
  });

  it('rejects numeric values in string mode tokens before apply', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.invalid = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'string',
        values: {
          dark: 720,
          light: 'auto',
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'String mode value must be a string or reference',
          path: 'semantic.invalid.value.values.dark',
        }),
      ]),
    );
  });

  it('accepts a matching recursive mode reference and rejects a shorter mode path', () => {
    const contract = createDefaultTokenContract();
    const recursiveValue = (apple: string) => ({
      collection: 'theme' as const,
      valueType: 'modes' as const,
      values: {
        dark: {
          collection: 'platform',
          valueType: 'color' as const,
          values: { android: '#202020', apple: '#101010', web: '#303030' },
        },
        light: {
          collection: 'platform',
          valueType: 'color' as const,
          values: { android: '#EEEEEE', apple, web: '#DDDDDD' },
        },
      },
    });
    const nestedCandidate = {
      type: 'modes' as const,
      value: recursiveValue('#ABCDEF'),
    };
    const nestedSource = {
      type: 'modes' as const,
      value: recursiveValue('{semantic.colors.nestedCandidate}'),
    };
    const themeOnly = {
      type: 'modes' as const,
      value: {
        collection: 'theme' as const,
        valueType: 'color' as const,
        values: { dark: '#111111', light: '#EEEEEE' },
      },
    };
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      nestedCandidate,
      nestedSource,
      themeOnly,
    };

    expect(
      validateTokenContract(contract).issues.find((issue) =>
        issue.path.startsWith('semantic.colors.nestedSource'),
      ),
    ).toBeUndefined();

    nestedSource.value.values.light.values.apple = '{semantic.colors.themeOnly}';
    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Mode reference path must match theme → platform',
          path: 'semantic.colors.nestedSource.value.values.light.values.apple',
        }),
      ]),
    );
  });

  it('allows flexible semantic typography depth and enforces preset properties', () => {
    const contract = createDefaultTokenContract();
    contract.semantic.typography = {
      invalid: {
        default: {
          'font-size': { type: 'string', value: '16' },
          'not-a-typography-variable': { type: 'number', value: 1 },
          'text-decoration-style': 'dotted',
        },
      },
    };

    expect(validateTokenContract(contract).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          message: 'Unsupported semantic typography property "not-a-typography-variable"',
          path: 'semantic.typography.invalid.default.not-a-typography-variable',
        }),
        expect.objectContaining({
          message: 'font-size must resolve to number, received string',
          path: 'semantic.typography.invalid.default.font-size',
        }),
        expect.objectContaining({
          message: 'Decoration style and thickness require an active text-decoration',
          path: 'semantic.typography.invalid.default',
        }),
      ]),
    );
    expect(
      validateTokenContract(contract).issues.find(
        (issue) => issue.message === 'Semantic typography presets require a category',
      ),
    ).toBeUndefined();
  });

  it('allows semantic typography presets to reuse other semantic typography variables', () => {
    const contract = createDefaultTokenContract();
    const result = validateTokenContract(contract);

    expect(result.valid).toBe(true);
    expect(
      result.issues.find((issue) =>
        issue.path.startsWith('semantic.typography.semantic.header-xl.default'),
      ),
    ).toBeUndefined();
  });
});
