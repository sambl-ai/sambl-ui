import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  normalizeTokenContract,
  reconcileTokenCompilePreview,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
  toFigmaApplyPlan,
  validateTokenContract,
} from '..';

const contractWithRemoval = (): TokenContractV1 => ({
  components: { items: {}, shared: {} },
  core: { palette: {} },
  metadata: { collectionMigrations: { theme: { sourceMode: 'dark', targetCollection: 'core' } } },
  modeCollections: {},
  schemaVersion: 1,
  semantic: {},
});

const manifestWithSource = (): TokenFigmaBindingManifest => ({
  collections: {
    theme: {
      collectionName: 'theme',
      contractPath: 'modeCollections.theme',
      defaultMode: 'light',
      figmaCollectionId: 'theme-id',
      managedModes: ['light', 'dark'],
      modeIdsByName: { light: 'light-id', dark: 'dark-id' },
    },
  },
  contractRevisionId: 'before',
  fileKey: 'file',
  manifestRevisionId: 'manifest',
  projectId: 'project',
  textStyles: {},
  updatedAt: 'now',
  variables: {},
});

describe('explicit removal of remaining native collection variables', () => {
  it('uses the chosen native mode and creates a core target even with no projected variables', () => {
    const preview = compileTokenContractPreview({
      contract: contractWithRemoval(),
      existingManifest: manifestWithSource(),
    });
    expect(preview.diagnostics).toEqual([]);
    expect(preview.plan.removedCollections).toEqual([
      {
        protectedVariableIds: [],
        sourceCollectionId: 'theme-id',
        sourceCollectionName: 'theme',
        sourceModeId: 'dark-id',
        sourceModeName: 'dark',
        targetCollectionName: 'core',
      },
    ]);
    expect(preview.plan.collectionsPlan).toEqual([
      expect.objectContaining({ collectionKey: 'core', modes: ['value'] }),
    ]);
  });

  it('preserves historical native identities through full reconciliation for retries', () => {
    const contract = contractWithRemoval();
    const original = manifestWithSource();
    const preview = compileTokenContractPreview({ contract, existingManifest: original });
    const result = commitTokenFigmaBindingManifest({
      currentRevisionId: 'after',
      projectId: 'project',
      existingManifest: original,
      payload: {
        commitScope: 'full-reconciliation',
        compilePlanId: preview.plan.compilePlanId,
        contractRevisionId: 'after',
        fileKey: 'file',
        collectionsPlan: preview.plan.collectionsPlan,
        operationResults: [
          {
            collectionId: 'core-id',
            modeIdsByName: { value: 'value-id' },
            operationId: 'collection:core',
            status: 'created',
          },
        ],
      },
    });
    expect(result.manifest.collections.theme).toEqual(original.collections.theme);
    const retry = compileTokenContractPreview({ contract, existingManifest: result.manifest });
    expect(retry.plan.removedCollections?.[0]).toMatchObject({
      sourceCollectionId: 'theme-id',
      sourceModeId: 'dark-id',
      targetCollectionId: 'core-id',
    });
  });

  it('selects native adoption with its core collection operation and drops completed adoption', () => {
    const preview = compileTokenContractPreview({
      contract: contractWithRemoval(),
      existingManifest: manifestWithSource(),
    });
    const selected = toFigmaApplyPlan(preview, { operationIds: ['collection:core'] });
    expect(selected.removedCollections).toEqual(preview.plan.removedCollections);
    expect(selected.collectionsPlan?.[0]?.collectionKey).toBe('core');
    expect(toFigmaApplyPlan(preview, { operationIds: [] }).removedCollections).toEqual([]);
    // Native inspection reports the core operation unchanged only once the source is gone.
    const completed = reconcileTokenCompilePreview(preview, ['collection:core']);
    expect(toFigmaApplyPlan(completed).removedCollections).toEqual([]);
  });

  it('protects all managed source identities even when only the core collection is selected', () => {
    const manifest = manifestWithSource();
    manifest.variables.managed = {
      tokenPath: 'managed',
      status: 'orphaned',
      figmaCollectionId: 'theme-id',
      figmaVariableId: 'primary',
      compatibilityBindings: [{ figmaCollectionId: 'theme-id', figmaVariableId: 'compatibility' }],
      pendingMigrationBindings: [
        { figmaCollectionId: 'theme-id', figmaVariableId: 'pending' },
        { figmaCollectionId: 'other-id', figmaVariableId: 'unrelated' },
      ],
    };
    manifest.retiredVariables = {
      retired: { figmaCollectionId: 'theme-id', figmaVariableId: 'retired' },
    };
    const preview = compileTokenContractPreview({
      contract: contractWithRemoval(),
      existingManifest: manifest,
    });
    const selected = toFigmaApplyPlan(preview, { operationIds: ['collection:core'] });
    expect(selected.variablesPlan).toEqual([]);
    expect(selected.retiredVariables).toEqual([]);
    expect(selected.removedCollections?.[0]?.protectedVariableIds).toEqual([
      'compatibility',
      'pending',
      'primary',
      'retired',
    ]);
  });

  it('does not infer deletion or a default mode from historical collection ownership', () => {
    const contract = contractWithRemoval();
    delete contract.metadata;
    const existingManifest = manifestWithSource();
    expect(
      compileTokenContractPreview({ contract, existingManifest }).plan.removedCollections,
    ).toBeUndefined();
    const missingMode = contractWithRemoval();
    missingMode.metadata = {
      collectionMigrations: { theme: { sourceMode: 'new-mode', targetCollection: 'core' } },
    };
    const missingModePreview = compileTokenContractPreview({
      contract: missingMode,
      existingManifest,
    });
    expect(missingModePreview.plan.removedCollections).toBeUndefined();
    expect(missingModePreview.diagnostics).toEqual([
      expect.objectContaining({
        code: 'STALE_FIGMA_BINDING',
        path: 'metadata.collectionMigrations.theme.sourceMode',
        message: expect.stringContaining('"new-mode"'),
      }),
    ]);
    expect(compileTokenContractPreview({ contract: missingMode }).diagnostics).toEqual([]);
  });

  it('does not migrate a collection that has been restored or recreated', () => {
    const contract = contractWithRemoval();
    contract.modeCollections.theme = { modes: ['light', 'dark'] };
    expect(
      compileTokenContractPreview({ contract, existingManifest: manifestWithSource() }).plan
        .removedCollections,
    ).toBeUndefined();
  });

  it('preserves explicit migration intent during normalization', () => {
    const contract = contractWithRemoval();
    expect(normalizeTokenContract(contract).metadata).toEqual(contract.metadata);
  });

  it('rejects migration requests for reserved core', () => {
    const contract = contractWithRemoval();
    contract.metadata = {
      collectionMigrations: { core: { sourceMode: 'value', targetCollection: 'core' } },
    };
    expect(validateTokenContract(contract).issues).toEqual([
      expect.objectContaining({ path: 'metadata.collectionMigrations.core', severity: 'error' }),
    ]);
  });
});
