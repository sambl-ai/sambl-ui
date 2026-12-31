import { describe, expect, it } from 'vitest';
import {
  compileTokenContractPreview,
  createDefaultTokenContract,
  migrateTokenContractComponentSizes,
  normalizeTokenContract,
  type TokenContractV1,
} from '..';

const legacyContract = (): TokenContractV1 =>
  ({
    ...createDefaultTokenContract(),
    metadata: {
      figmaVariableScopes: {
        'semantic.effect.shadow.100': ['EFFECT_COLOR'],
        'semantic.colors.border.transparent': ['STROKE_COLOR'],
      },
      semanticColorScopes: { custom: ['TEXT_FILL'] },
    },
  }) as unknown as TokenContractV1;

describe.each([
  ['normalization', normalizeTokenContract],
  [
    'persistence migration',
    (contract: TokenContractV1) => migrateTokenContractComponentSizes(contract).contract,
  ],
] as const)('legacy metadata cleanup during %s', (_, normalize) => {
  it('removes Figma overrides while preserving editable semantic scopes and the input', () => {
    const source = legacyContract();
    const result = normalize(source);
    expect(result.metadata).toEqual({ semanticColorScopes: { custom: ['TEXT_FILL'] } });
    expect(source.metadata).toHaveProperty('figmaVariableScopes');
    expect(normalize(result)).toEqual(result);
  });

  it('removes an empty legacy metadata container', () => {
    const source = legacyContract();
    if (source.metadata) delete source.metadata.semanticColorScopes;
    const result = normalize(source);
    expect(result).not.toHaveProperty('metadata');
    expect(source.metadata).toHaveProperty('figmaVariableScopes');
  });
});

it('ignores legacy Figma overrides during compilation', () => {
  const preview = compileTokenContractPreview({ contract: legacyContract() });
  expect(preview.diagnostics).toEqual([]);
  const plans = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));
  expect(plans.get('semantic.effect.shadow.100')?.scopes).toEqual([]);
  expect(plans.get('semantic.colors.border.transparent')?.scopes).toEqual([
    'SHAPE_FILL',
    'STROKE_COLOR',
  ]);
});
