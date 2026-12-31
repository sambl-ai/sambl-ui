import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  type TokenContractV1,
} from '..';

const contract: TokenContractV1 = {
  components: { items: {}, shared: {}, stateSchema: { groups: {} } },
  core: { palette: {}, space: { gap: { type: 'number', value: 8 } } },
  modeCollections: {},
  schemaVersion: 1,
  semantic: {},
};

const preview = () =>
  compileTokenContractPreview({
    contract,
    options: { target: { fileKey: 'file', kind: 'figma-variables' } },
  });

const source = { figmaCollectionId: 'old-collection', figmaVariableId: 'old-variable' };

const createAppliedManifest = () => {
  const { plan } = preview();
  return commitTokenFigmaBindingManifest({
    currentRevisionId: 'revision',
    projectId: 'project',
    payload: {
      compilePlanId: plan.compilePlanId,
      collectionsPlan: plan.collectionsPlan,
      variablesPlan: plan.variablesPlan,
      fileKey: 'file',
      contractRevisionId: 'revision',
      operationResults: [
        ...(plan.collectionsPlan ?? []).map((item) => ({
          operationId: item.operationId,
          collectionId: 'collection',
          modeIdsByName: { value: 'mode' },
          status: 'updated' as const,
        })),
        ...(plan.variablesPlan ?? []).map((item) => ({
          operationId: item.operationId,
          collectionId: 'collection',
          variableId: 'variable',
          pendingMigrationBindings: [source],
          status: 'updated' as const,
        })),
      ],
    },
  }).manifest;
};

describe('pending variable migration', () => {
  it('retries only the pending variable while retaining its native identity', () => {
    const manifest = createAppliedManifest();
    expect(manifest.variables['core.space.gap']?.pendingMigrationBindings).toEqual([source]);
    const retry = compileTokenContractPreview({ contract, existingManifest: manifest });
    expect(retry.plan.variablesPlan?.[0]?.pendingMigrationBindings).toEqual([source]);
    expect(retry.plan.applyOperations?.map((item) => item.operationId)).toContain(
      'variable:core.space.gap',
    );
  });

  it('clears pending sources after completed remapping but retains the desired operation', () => {
    const existingManifest = createAppliedManifest();
    const retry = compileTokenContractPreview({ contract, existingManifest });
    const completed = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision',
      existingManifest,
      projectId: 'project',
      payload: {
        compilePlanId: retry.plan.compilePlanId,
        contractRevisionId: 'revision',
        fileKey: 'file',
        collectionsPlan: retry.plan.collectionsPlan,
        variablesPlan: retry.plan.variablesPlan,
        operationResults: [
          {
            collectionId: 'collection',
            variableId: 'variable',
            deletedVariableIds: ['old-variable'],
            operationId: 'variable:core.space.gap',
            status: 'updated',
          },
        ],
      },
    }).manifest;
    expect(completed.variables['core.space.gap']?.pendingMigrationBindings).toBeUndefined();
    expect(
      compileTokenContractPreview({ contract, existingManifest: completed }).plan.applyOperations,
    ).toContainEqual(expect.objectContaining({ operationId: 'variable:core.space.gap' }));
  });
});
