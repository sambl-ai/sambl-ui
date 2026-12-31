import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  reconcileTokenCompilePreview,
  type TokenCompilePreviewResult,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
  type TokenFigmaBindingManifestCommitRequest,
} from '..';

const oldProxyPath = 'figma-only.palette-alpha.theme.palette.neutral.100.16';
const newProxyPath = 'figma-only.palette-alpha.core.palette.neutral.100.16';
const oldProxyId = `variable:${oldProxyPath}`;
const newProxyId = `variable:${newProxyPath}`;
const source = { figmaCollectionId: 'collection:theme', figmaVariableId: oldProxyId };

const createContract = (collapsed = false): TokenContractV1 => ({
  components: { items: {}, shared: {} },
  core: {
    palette: {
      neutral: {
        '100': collapsed
          ? { type: 'color', value: '#222222' }
          : {
              type: 'modes',
              value: {
                collection: 'theme',
                valueType: 'color',
                values: { light: '#eeeeee', dark: '#222222' },
              },
            },
      },
    },
  },
  modeCollections: collapsed ? {} : { theme: { modes: ['light', 'dark'] } },
  schemaVersion: 1,
  semantic: {
    colors: {
      background: {
        subtle: { type: 'color', value: { color: '{core.palette.neutral.100}', alpha: 0.16 } },
      },
    },
  },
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
          variableId: `variable:${plan.tokenPath}`,
        })),
      ],
      ...overrides,
    },
  });

describe('alpha helper collection migration', () => {
  it.each([false, true])(
    'keeps colliding core and semantic helper suffixes separate in scoped compile: %s',
    (scoped) => {
      const contract = createContract();
      contract.modeCollections.platform = { modes: ['web', 'mobile'] };
      contract.semantic.palette = {
        neutral: {
          '100': {
            type: 'modes',
            value: {
              collection: 'platform',
              valueType: 'color',
              values: { web: '#ff0000', mobile: '#00ff00' },
            },
          },
        },
      };
      contract.semantic.colors = {
        'core-overlay': {
          type: 'color',
          value: { color: '{core.palette.neutral.100}', alpha: 0.5 },
        },
        'semantic-overlay': {
          type: 'color',
          value: { color: '{semantic.palette.neutral.100}', alpha: 0.5 },
        },
      };
      const originalPreview = compileTokenContractPreview({ contract });
      const manifest = commit(originalPreview).manifest;
      const options = scoped ? { changedPaths: ['core.palette.neutral.100'] } : {};
      const repeated = compileTokenContractPreview({
        contract,
        existingManifest: manifest,
        options,
      });
      const helpers = repeated.plan.variablesPlan?.filter((plan) => plan.figmaOnly) ?? [];
      expect(helpers.length).toBeGreaterThan(0);
      for (const helper of helpers) {
        expect(helper.pendingMigrationBindings).toBeUndefined();
        expect(helper.collectionMigration).toBeUndefined();
      }
      const semanticHelperPath = 'figma-only.palette-alpha.platform.palette.neutral.100.50';
      const originalBinding = manifest.variables[semanticHelperPath];
      if (!originalBinding) throw new Error('Missing semantic helper fixture');
      manifest.variables[semanticHelperPath] = {
        tokenPath: semanticHelperPath,
        status: 'orphaned',
        figmaCollectionId: originalBinding.figmaCollectionId,
        figmaVariableId: originalBinding.figmaVariableId,
      };
      const legacy = compileTokenContractPreview({ contract, existingManifest: manifest, options });
      for (const helper of legacy.plan.variablesPlan?.filter((plan) => plan.figmaOnly) ?? [])
        expect(helper.pendingMigrationBindings).toBeUndefined();
    },
  );

  it.each([true, false])(
    'resolves collapsed composite semantic sources when consumer remains: %s',
    (keepConsumer) => {
      const contract = createContract();
      const consumer = {
        type: 'color' as const,
        value: { color: '{semantic.colors.base}', alpha: 0.25 },
      };
      contract.semantic.colors = {
        base: {
          type: 'modes',
          value: {
            collection: 'theme',
            valueType: 'color',
            values: {
              light: { color: '#ffffff', alpha: 0.5 },
              dark: { color: '#000000', alpha: 0.4 },
            },
          },
        },
        overlay: consumer,
      };
      const originalPreview = compileTokenContractPreview({ contract });
      const original = commit(originalPreview).manifest;
      const sourcePath = 'figma-only.palette-alpha.theme.colors.base.25';
      expect(
        originalPreview.plan.variablesPlan?.find((plan) => plan.tokenPath === sourcePath)
          ?.valuesByMode.dark,
      ).toMatchObject({ a: 0.1 });
      const collapsed = createContract(true);
      collapsed.semantic.colors = {
        base: { type: 'color', value: { color: '#000000', alpha: 0.4 } },
        ...(keepConsumer && { overlay: consumer }),
      };
      const preview = compileTokenContractPreview({
        contract: collapsed,
        existingManifest: original,
      });
      const expectedPath = keepConsumer
        ? 'figma-only.palette-alpha.core.colors.base.25'
        : sourcePath;

      expect(preview.diagnostics).toEqual([]);
      expect(
        preview.plan.variablesPlan?.find((plan) => plan.tokenPath === expectedPath),
      ).toMatchObject({
        collectionKey: 'core',
        collectionMigration: {
          sourceCollectionId: 'collection:theme',
          sourceVariableId: `variable:${sourcePath}`,
        },
        valuesByMode: { value: { type: 'color', r: 0, g: 0, b: 0, a: 0.1 } },
      });
    },
  );

  it('migrates equivalent helper identities when their generated collection prefix changes', () => {
    const original = commit(compileTokenContractPreview({ contract: createContract() })).manifest;
    const preview = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: original,
    });
    const proxy = preview.plan.variablesPlan?.find((plan) => plan.tokenPath === newProxyPath);

    expect(preview.diagnostics).toEqual([]);
    expect(proxy).toMatchObject({
      collectionKey: 'core',
      existingVariableId: oldProxyId,
      collectionMigration: {
        sourceCollectionId: source.figmaCollectionId,
        sourceVariableId: oldProxyId,
      },
      valuesByMode: { value: { type: 'color', a: 0.16 } },
    });
    expect(preview.plan.retiredVariables).toContainEqual({
      ...source,
      tokenPath: oldProxyPath,
      managed: true,
    });
    expect(
      reconcileTokenCompilePreview(preview, [`variable:${newProxyPath}`]).plan.applyOperations,
    ).toContainEqual(expect.objectContaining({ operationId: `variable:${newProxyPath}` }));
  });

  it('repairs old sources when a previous apply already created the target helper', () => {
    const original = commit(compileTokenContractPreview({ contract: createContract() })).manifest;
    const targetOnlyPreview = compileTokenContractPreview({ contract: createContract(true) });
    const previousApply = commit(targetOnlyPreview, original).manifest;
    const recovery = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: previousApply,
    });
    const proxy = recovery.plan.variablesPlan?.find((plan) => plan.tokenPath === newProxyPath);

    expect(proxy?.existingVariableId).toBe(newProxyId);
    expect(proxy?.collectionMigration).toBeUndefined();
    expect(proxy?.pendingMigrationBindings).toEqual([source]);
    const completed = commit(recovery, previousApply, {
      retiredVariableResults: [
        { tokenPath: oldProxyPath, variableId: oldProxyId, status: 'missing' },
      ],
    });
    expect(completed.manifest.variables[oldProxyPath]).toBeUndefined();
    expect(completed.manifest.variables[newProxyPath]?.figmaVariableId).toBe(newProxyId);
    const retry = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: completed.manifest,
    });
    expect(
      retry.plan.variablesPlan?.find((plan) => plan.tokenPath === newProxyPath)
        ?.pendingMigrationBindings,
    ).toBeUndefined();
  });

  it('recovers identities retained only in the legacy retirement queue', () => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract() })).manifest;
    delete manifest.variables[oldProxyPath];
    manifest.retiredVariables = { [oldProxyPath]: source };
    const preview = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: manifest,
    });

    expect(
      preview.plan.variablesPlan?.find((plan) => plan.tokenPath === newProxyPath)
        ?.collectionMigration,
    ).toEqual({
      sourceCollectionId: source.figmaCollectionId,
      sourceVariableId: oldProxyId,
    });
  });

  it('does not remap helpers with different colors or opacity into a selected target', () => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract() })).manifest;
    manifest.retiredVariables = {
      'figma-only.palette-alpha.theme.palette.neutral.100.8': {
        figmaCollectionId: 'collection:theme',
        figmaVariableId: 'other-opacity',
      },
      'figma-only.palette-alpha.theme.palette.neutral.200.16': {
        figmaCollectionId: 'collection:theme',
        figmaVariableId: 'other-color',
      },
    };
    const preview = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: manifest,
    });
    const proxy = preview.plan.variablesPlan?.find((plan) => plan.tokenPath === newProxyPath);

    expect(proxy?.pendingMigrationBindings).toBeUndefined();
    expect(preview.plan.variablesPlan).toContainEqual(
      expect.objectContaining({
        tokenPath: 'figma-only.palette-alpha.theme.palette.neutral.100.8',
        collectionMigration: {
          sourceCollectionId: 'collection:theme',
          sourceVariableId: 'other-opacity',
        },
        valuesByMode: { value: expect.objectContaining({ a: 0.08 }) },
      }),
    );
    expect(preview.plan.retiredVariables?.map((entry) => entry.figmaVariableId)).toContain(
      'other-color',
    );
  });

  it('cleans removed helper paths when a collection edit expands the complete variable projection', () => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract() })).manifest;
    const obsoletePath = 'figma-only.palette-alpha.theme.palette.neutral.200.8';
    manifest.variables[obsoletePath] = {
      status: 'orphaned',
      tokenPath: obsoletePath,
      figmaCollectionId: 'collection:theme',
      figmaVariableId: 'obsolete-alpha-helper',
    };
    const preview = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: manifest,
      options: { changedPaths: ['modeCollections'] },
    });

    expect(preview.plan.bindingManifestScope).toBe('scoped-patch');
    expect(preview.plan.retiredVariables).toContainEqual({
      figmaCollectionId: 'collection:theme',
      figmaVariableId: 'obsolete-alpha-helper',
      managed: true,
      tokenPath: obsoletePath,
    });
    expect(preview.plan.applyOperations).toContainEqual({
      operationType: 'cleanup-retired-variable',
      operationId: `retired-variable:${obsoletePath}`,
      tokenPath: obsoletePath,
    });
  });

  it('moves helpers absent from the chosen appearance and retains their stable identity on later applies', () => {
    const contract = createContract();
    contract.semantic.colors = {
      background: {
        subtle: { type: 'color', value: { color: '{core.palette.neutral.100}', alpha: 0.08 } },
      },
    };
    const original = commit(compileTokenContractPreview({ contract })).manifest;
    const retainedPath = 'figma-only.palette-alpha.theme.palette.neutral.100.8';
    const collapsed = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: original,
    });
    const helper = collapsed.plan.variablesPlan?.find((plan) => plan.tokenPath === retainedPath);
    expect(helper).toMatchObject({
      collectionKey: 'core',
      collectionMigration: {
        sourceCollectionId: 'collection:theme',
        sourceVariableId: `variable:${retainedPath}`,
      },
      valuesByMode: { value: { type: 'color', a: 0.08, r: 34 / 255 } },
    });
    expect(collapsed.plan.retiredVariables).not.toContainEqual(
      expect.objectContaining({ tokenPath: retainedPath }),
    );
    const applied = commit(collapsed, original).manifest;
    const repeated = compileTokenContractPreview({
      contract: createContract(true),
      existingManifest: applied,
    });
    expect(
      repeated.plan.variablesPlan?.find((plan) => plan.tokenPath === retainedPath),
    ).toMatchObject({
      collectionKey: 'core',
      existingVariableId: `variable:${retainedPath}`,
      collectionMigration: undefined,
    });
    expect(repeated.plan.retiredVariables).not.toContainEqual(
      expect.objectContaining({ tokenPath: retainedPath }),
    );

    const reused = createContract(true);
    reused.semantic.colors = contract.semantic.colors;
    const reuse = compileTokenContractPreview({ contract: reused, existingManifest: applied });
    expect(
      reuse.plan.variablesPlan?.filter((plan) => plan.variableName === 'palette/neutral/100/8'),
    ).toHaveLength(1);
    expect(reuse.plan.variablesPlan).toContainEqual(
      expect.objectContaining({
        tokenPath: retainedPath,
        existingVariableId: `variable:${retainedPath}`,
      }),
    );
  });
});
