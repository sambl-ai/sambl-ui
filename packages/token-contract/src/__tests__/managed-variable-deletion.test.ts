import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  reconcileTokenCompilePreview,
  type TokenCompilePreviewResult,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
  type TokenFigmaBindingManifestCommitRequest,
  toFigmaApplyPlan,
} from '..';

const tokenPath = 'semantic.colors.background.extra';
const oldId = 'variable:literal';
const newId = 'variable:theme';
const source = { figmaCollectionId: 'collection:core', figmaVariableId: oldId };
const createContract = (): TokenContractV1 => ({
  components: { items: {}, shared: {} },
  core: { palette: {} },
  modeCollections: { theme: { modes: ['light', 'dark'] } },
  schemaVersion: 1,
  semantic: { colors: { background: { extra: { type: 'color', value: '#ffffff' } } } },
});

const commit = (
  preview: TokenCompilePreviewResult,
  existingManifest?: TokenFigmaBindingManifest,
  overrides: Partial<TokenFigmaBindingManifestCommitRequest> = {},
) =>
  commitTokenFigmaBindingManifest({
    currentRevisionId: 'revision',
    existingManifest,
    projectId: 'project',
    payload: {
      compilePlanId: preview.plan.compilePlanId,
      contractRevisionId: 'revision',
      fileKey: 'file',
      collectionsPlan: preview.plan.collectionsPlan,
      variablesPlan: preview.plan.variablesPlan,
      operationResults: [
        ...(preview.plan.collectionsPlan ?? []).map((plan) => ({
          collectionId: `collection:${plan.collectionKey}`,
          modeIdsByName: Object.fromEntries(plan.modes.map((mode) => [mode, `mode:${mode}`])),
          operationId: plan.operationId,
          status: 'updated' as const,
        })),
        ...(preview.plan.variablesPlan ?? []).map((plan) => ({
          collectionId: `collection:${plan.collectionKey}`,
          operationId: plan.operationId,
          status: 'updated' as const,
          variableId: plan.collectionKey === 'core' ? oldId : newId,
        })),
      ],
      ...overrides,
    },
  });

const setColor = (contract: TokenContractV1, color: string): void => {
  contract.semantic.colors = { background: { extra: { type: 'color', value: color } } };
};

describe('managed variable deletion lifecycle', () => {
  it('plans deletion after create, patch and literal-to-modes migration, preserving failed sources', () => {
    const contract = createContract();
    const created = commit(compileTokenContractPreview({ contract })).manifest;
    expect(created.variables[tokenPath]?.figmaVariableId).toBe(oldId);
    setColor(contract, '#210c45');
    const patch = compileTokenContractPreview({ contract, existingManifest: created });
    expect(patch.plan.variablesPlan?.[0]?.existingVariableId).toBe(oldId);
    const updated = commit(patch, created).manifest;
    contract.semantic.colors = {
      background: {
        extra: {
          type: 'modes',
          value: {
            collection: 'theme',
            valueType: 'color',
            values: { light: '#a6ee3a', dark: '#ee3a3a' },
          },
        },
      },
    };
    const migration = compileTokenContractPreview({ contract, existingManifest: updated });
    expect(migration.plan.variablesPlan?.[0]?.collectionMigration).toMatchObject({
      sourceVariableId: oldId,
    });
    const migrated = commit(migration, updated, {
      operationResults: [
        {
          collectionId: 'collection:theme',
          operationId: `variable:${tokenPath}`,
          pendingMigrationBindings: [source],
          status: 'updated',
          variableId: newId,
        },
      ],
    }).manifest;
    contract.semantic.colors = { background: {} };
    const deletion = compileTokenContractPreview({ contract, existingManifest: migrated });
    const operationId = `retired-variable:${tokenPath}`;
    expect(deletion.plan.applyOperations).toContainEqual({
      operationId,
      operationType: 'cleanup-retired-variable',
      tokenPath,
    });
    expect(
      deletion.plan.applyOperations?.filter((operation) => operation.operationId === operationId),
    ).toHaveLength(1);
    const selected = toFigmaApplyPlan(reconcileTokenCompilePreview(deletion, [operationId]), {
      operationIds: [operationId],
    });
    expect(selected.retiredVariables).toEqual([
      { figmaCollectionId: 'collection:theme', figmaVariableId: newId, managed: true, tokenPath },
      { ...source, managed: true, tokenPath },
    ]);
    expect(selected.variablesPlan).toEqual([]);
    const failed = commit(deletion, migrated, {
      operationResults: [],
      retiredVariableResults: [
        { status: 'deleted', tokenPath, variableId: newId },
        { status: 'in-use', tokenPath, variableId: oldId },
      ],
    });
    expect(failed.manifest.variables[tokenPath]?.pendingMigrationBindings).toEqual([source]);
    expect(failed.manifest.hasUnappliedOperations).toBe(true);
    expect(failed.warnings).toHaveLength(1);
    const retry = compileTokenContractPreview({ contract, existingManifest: failed.manifest });
    expect(retry.plan.retiredVariables).toHaveLength(2);
    const completed = commit(retry, failed.manifest, {
      operationResults: [],
      retiredVariableResults: [
        { status: 'missing', tokenPath, variableId: newId },
        { status: 'deleted', tokenPath, variableId: oldId },
      ],
    }).manifest;
    expect(completed.variables[tokenPath]).toBeUndefined();
    expect(
      compileTokenContractPreview({ contract, existingManifest: completed }).plan.retiredVariables,
    ).toEqual([]);
  });

  it('retains absent IDs when cleanup was not run, and accepts identity-only orphan bindings', () => {
    const contract = createContract();
    const applied = commit(compileTokenContractPreview({ contract })).manifest;
    const binding = applied.variables[tokenPath];
    if (!binding) throw new Error('Expected applied identity');
    applied.variables[tokenPath] = {
      figmaCollectionId: binding.figmaCollectionId,
      figmaVariableId: binding.figmaVariableId,
      status: 'orphaned',
      tokenPath,
    };
    contract.semantic.colors = {};
    const removed = compileTokenContractPreview({ contract, existingManifest: applied });
    const unconfirmed = commit(removed, applied, { operationResults: [] }).manifest;
    expect(unconfirmed.variables[tokenPath]?.figmaVariableId).toBe(oldId);
    expect(
      compileTokenContractPreview({ contract, existingManifest: unconfirmed }).plan
        .retiredVariables,
    ).toEqual([{ ...source, managed: true, tokenPath }]);
  });

  it('never infers removal from paths omitted by a scoped compile', () => {
    const contract = createContract();
    contract.core.space = { gap: { type: 'number', value: 4 } };
    const applied = commit(compileTokenContractPreview({ contract })).manifest;
    setColor(contract, '#000000');
    const scoped = compileTokenContractPreview({
      contract,
      existingManifest: applied,
      options: { changedPaths: [tokenPath] },
    });
    expect(scoped.plan.bindingManifestScope).toBe('scoped-patch');
    expect(scoped.plan.retiredVariables).toEqual([]);
  });
});
