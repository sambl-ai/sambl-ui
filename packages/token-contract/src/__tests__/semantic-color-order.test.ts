import { describe, expect, it } from 'vitest';
import { compileTokenContractPreview, type TokenContractV1, toFigmaApplyPlan } from '..';

const shuffledGroups = ['overlay', 'content', 'background', 'layer', 'border'];
const ascendingGroups = ['background', 'border', 'content', 'layer', 'overlay'];
const createContract = (groups: string[]): TokenContractV1 => ({
  schemaVersion: 1,
  core: {
    palette: {},
    space: { last: { type: 'number', value: 8 }, first: { type: 'number', value: 4 } },
  },
  semantic: {
    colors: Object.fromEntries(
      groups.map((group) => [
        group,
        {
          'z-token': { type: 'color', value: '#112233' },
          'a-token': { type: 'color', value: '#445566' },
        },
      ]),
    ),
  },
  components: { items: {} },
  modeCollections: {},
});

describe('semantic color group compilation order', () => {
  it('uses ascending groups for cold Apply while preserving authored token and unrelated branch order', () => {
    const contract = createContract(shuffledGroups);
    const original = JSON.stringify(contract);
    const preview = compileTokenContractPreview({ contract });
    const expected = [
      'space/last',
      'space/first',
      ...ascendingGroups.flatMap((group) => [`colors/${group}/z-token`, `colors/${group}/a-token`]),
    ];

    expect(preview.diagnostics).toEqual([]);
    expect(preview.plan.variablesPlan?.map((variable) => variable.variableName)).toEqual(expected);
    expect(
      preview.plan.applyOperations
        ?.filter((operation) => operation.operationType === 'upsert-variable')
        .map((operation) => operation.variableName),
    ).toEqual(expected);
    expect(
      toFigmaApplyPlan(preview).variablesPlan?.map((variable) => variable.variableName),
    ).toEqual(expected);
    expect(JSON.stringify(contract)).toBe(original);
    expect(Object.keys(contract.semantic.colors ?? {})).toEqual(shuffledGroups);
  });

  it('gives the same group order for shuffled input and scoped selections', () => {
    const first = compileTokenContractPreview({ contract: createContract(shuffledGroups) });
    const reversed = compileTokenContractPreview({
      contract: createContract([...shuffledGroups].reverse()),
    });
    expect(first.plan.variablesPlan).toEqual(reversed.plan.variablesPlan);

    const scoped = compileTokenContractPreview({
      contract: createContract(shuffledGroups),
      options: { changedPaths: ['semantic.colors.overlay', 'semantic.colors.border'] },
    });
    expect(scoped.plan.variablesPlan?.map((variable) => variable.variableName)).toEqual([
      'colors/border/z-token',
      'colors/border/a-token',
      'colors/overlay/z-token',
      'colors/overlay/a-token',
    ]);
  });
});
