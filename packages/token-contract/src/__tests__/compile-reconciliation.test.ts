import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  createDefaultTokenContract,
  reconcileTokenCompilePreview,
} from '..';

const createPreview = () => {
  const contract = createDefaultTokenContract();
  contract.semantic.profile = { label: { type: 'string', value: 'Sambl' } };
  return compileTokenContractPreview({ contract });
};

describe('token compile reconciliation', () => {
  it('uses opaque compile identifiers and stores identity-only bindings', () => {
    const preview = createPreview();
    const firstVariable = preview.plan.variablesPlan?.[0];
    const firstCollection = preview.plan.collectionsPlan?.[0];
    if (!(firstVariable && firstCollection)) throw new Error('Missing compile fixture');

    const result = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision',
      projectId: 'project',
      payload: {
        collectionsPlan: [firstCollection],
        compilePlanId: preview.plan.compilePlanId,
        contractRevisionId: 'revision',
        fileKey: 'file',
        operationResults: [
          {
            collectionId: 'collection',
            modeIdsByName: { value: 'mode' },
            operationId: firstCollection.operationId,
            status: 'created',
          },
          {
            collectionId: 'collection',
            operationId: firstVariable.operationId,
            status: 'created',
            variableId: 'variable',
          },
        ],
        variablesPlan: [firstVariable],
      },
    });

    expect(preview.plan.compilePlanId).toMatch(/^compile_\d+_\d+$/);
    expect(result.manifest.compilePlanId).toBe(preview.plan.compilePlanId);
    expect(JSON.stringify(result.manifest)).not.toContain('valuesByMode');
  });

  it('keeps desired operations when the manifest cannot prove native equality', () => {
    const preview = createPreview();
    const manifest = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision',
      projectId: 'project',
      payload: {
        collectionsPlan: preview.plan.collectionsPlan,
        compilePlanId: preview.plan.compilePlanId,
        contractRevisionId: 'revision',
        fileKey: 'file',
        operationResults: [],
        variablesPlan: preview.plan.variablesPlan,
      },
    }).manifest;
    const next = compileTokenContractPreview({
      contract: createDefaultTokenContract(),
      existingManifest: manifest,
    });
    expect(next.plan.applyOperations?.length).toBeGreaterThan(0);
  });

  it('filters exact native matches while retaining collection and style dependencies', () => {
    const preview = createPreview();
    const variable = preview.plan.variablesPlan?.[0];
    const collection = preview.plan.collectionsPlan?.find(
      (candidate) => candidate.collectionKey === variable?.collectionKey,
    );
    if (!(variable && collection)) throw new Error('Missing compile fixture');

    const reconciled = reconcileTokenCompilePreview(preview, [collection.operationId]);
    expect(reconciled.plan.applyOperations?.map((operation) => operation.operationId)).toContain(
      collection.operationId,
    );

    const allUnchanged = reconcileTokenCompilePreview(
      preview,
      preview.plan.applyOperations?.map((operation) => operation.operationId) ?? [],
    );
    expect(allUnchanged.plan.applyOperations).toEqual([]);
  });
});
