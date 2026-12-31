import { describe, expect, it } from 'vitest';
import { compileTokenContractPreview, type TokenContractV1, validateTokenContract } from '..';

const fixture = (): TokenContractV1 => ({
  schemaVersion: 1,
  modeCollections: { theme: { modes: ['light', 'dark'] }, platform: { modes: ['web', 'apple'] } },
  core: {
    palette: {},
    space: {
      small: { type: 'number', value: 4 },
    },
  },
  semantic: {
    spacing: {
      'constant-double': { type: 'number', value: '{core.space.small} * 2' },
      alias: { type: 'number', value: '{semantic.spacing.constant-double}' },
      source: {
        type: 'modes',
        value: { collection: 'theme', valueType: 'number', values: { light: 4, dark: 8 } },
      },
      double: { type: 'number', value: '{semantic.spacing.source} * 2' },
      nested: {
        type: 'modes',
        value: {
          collection: 'platform',
          valueType: 'number',
          values: {
            web: '{semantic.spacing.source} * 2',
            apple: '{semantic.spacing.source} + 1',
          },
        },
      },
    },
  },
  components: { items: {} },
});

describe('Figma arithmetic projection', () => {
  it('recomputes arithmetic through an alias when only its original source changed', () => {
    const source = fixture();
    source.semantic.indirect = {
      alias: { type: 'number', value: '{core.space.small}' },
      calculated: { type: 'number', value: '{semantic.indirect.alias} * 3' },
    };
    const preview = compileTokenContractPreview({
      contract: source,
      options: { changedPaths: ['core.space.small'] },
    });
    expect(
      preview.plan.variablesPlan?.find((plan) => plan.tokenPath === 'semantic.indirect.calculated'),
    ).toMatchObject({
      valuesByMode: { value: 12 },
      dependencyPaths: ['semantic.indirect.alias', 'core.space.small'],
    });
  });
  it('materializes finite numeric expressions and preserves direct aliases to their results', () => {
    const source = fixture();
    const preview = compileTokenContractPreview({ contract: source });
    expect(preview.diagnostics).toEqual([]);
    const plans = preview.plan.variablesPlan ?? [];
    expect(
      plans.find((plan) => plan.tokenPath === 'semantic.spacing.constant-double'),
    ).toMatchObject({
      valuesByMode: { value: 8 },
      materialized: true,
      aliasPreserved: false,
      dependencyPaths: ['core.space.small'],
    });
    expect(plans.find((plan) => plan.tokenPath === 'semantic.spacing.alias')).toMatchObject({
      aliasPreserved: true,
    });
    expect(plans.find((plan) => plan.tokenPath === 'semantic.spacing.double')).toMatchObject({
      valuesByMode: { light: 8, dark: 16 },
      materialized: true,
    });
    expect(
      plans.find((plan) => plan.tokenPath === 'semantic.spacing.nested.platform.theme.light'),
    ).toMatchObject({
      valuesByMode: { web: 8, apple: 5 },
      materialized: true,
      dependencyPaths: ['semantic.spacing.source'],
    });
    expect(
      plans.find((plan) => plan.tokenPath === 'semantic.spacing.nested.platform.theme.dark'),
    ).toMatchObject({
      valuesByMode: { web: 16, apple: 9 },
    });
  });

  it('rejects overflow in a non-default referenced mode before Figma or UI export', () => {
    const source = fixture();
    source.semantic.spacing = {
      source: {
        type: 'modes',
        value: { collection: 'theme', valueType: 'number', values: { light: 4, dark: 1e308 } },
      },
      double: { type: 'number', value: '{semantic.spacing.source} * 2' },
    };
    const validation = validateTokenContract(source);
    expect(validation.valid).toBe(false);
    expect(validation.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: 'semantic.spacing.double.value',
          message: 'Number expression result must be finite',
        }),
      ]),
    );
  });
});
