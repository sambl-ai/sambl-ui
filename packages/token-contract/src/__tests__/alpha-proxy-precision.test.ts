import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  type TokenCompilePreviewResult,
  type TokenContractV1,
  type TokenFigmaAlphaProxy,
  type TokenFigmaBindingManifest,
} from '..';

const sourcePath = 'core.palette.neutral.100';
const createContract = (alpha: number, collapsed = false): TokenContractV1 => ({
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
  semantic: collapsed
    ? {}
    : {
        colors: {
          overlay: { type: 'color', value: { color: `{${sourcePath}}`, alpha } },
        },
      },
});

const commit = (
  preview: TokenCompilePreviewResult,
  existingManifest?: TokenFigmaBindingManifest,
  recovered?: TokenFigmaAlphaProxy,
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
          alphaProxy: plan.alphaProxyRecovery ? recovered : undefined,
          collectionId: `collection:${plan.collectionKey}`,
          operationId: plan.operationId,
          status: 'updated' as const,
          variableId: `variable:${plan.tokenPath}`,
        })),
      ],
    },
  }).manifest;

describe('retained alpha helper precision', () => {
  it.each([0.125, 0.001])('retains exact multiplier %s independently of rounded names', (alpha) => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract(alpha) }));
    const preview = compileTokenContractPreview({
      contract: createContract(alpha, true),
      existingManifest: manifest,
    });
    const helper = preview.plan.variablesPlan?.find((plan) => plan.figmaOnly);
    expect(helper?.alphaProxy).toEqual({ sourcePath, alpha });
    expect(helper?.alphaProxyRecovery).toBeUndefined();
    expect(helper?.valuesByMode.value).toMatchObject({ type: 'color', a: alpha });
    expect(helper?.collectionMigration?.sourceCollectionId).toBe('collection:theme');
  });

  it.each([0.125, 0.001])('requires native recovery for a legacy multiplier %s', (alpha) => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract(alpha) }));
    for (const binding of Object.values(manifest.variables)) delete binding.alphaProxy;
    const contract = createContract(alpha, true);
    const preview = compileTokenContractPreview({ contract, existingManifest: manifest });
    const helper = preview.plan.variablesPlan?.find((plan) => plan.figmaOnly);
    if (!helper) throw new Error('Expected retained helper');
    const assumedAlpha = alpha === 0.001 ? 1 : 0.13;
    expect(helper.alphaProxyRecovery).toEqual({
      assumedAlpha,
      sourcePath,
      sourceVariableId: `variable:${sourcePath}`,
      helperVariableId: `variable:${helper.tokenPath}`,
    });
    expect(helper.valuesByMode.value).toMatchObject({ type: 'color', a: assumedAlpha });
    const withoutRecovery = commit(preview, manifest);
    expect(withoutRecovery.variables[helper.tokenPath]?.alphaProxy).toBeUndefined();

    const applied = commit(preview, manifest, { sourcePath, alpha });
    expect(applied.variables[helper.tokenPath]?.alphaProxy).toEqual({ sourcePath, alpha });
    const repeated = compileTokenContractPreview({ contract, existingManifest: applied });
    const repeatedHelper = repeated.plan.variablesPlan?.find((plan) => plan.figmaOnly);
    expect(repeatedHelper?.alphaProxyRecovery).toBeUndefined();
    expect(repeatedHelper?.valuesByMode.value).toMatchObject({ type: 'color', a: alpha });
  });

  it('uses the original base binding retained during a partial migration', () => {
    const manifest = commit(compileTokenContractPreview({ contract: createContract(0.125) }));
    for (const binding of Object.values(manifest.variables)) delete binding.alphaProxy;
    const base = manifest.variables[sourcePath];
    if (!base) throw new Error('Expected base fixture');
    base.pendingMigrationBindings = [
      { figmaCollectionId: base.figmaCollectionId, figmaVariableId: base.figmaVariableId },
    ];
    base.figmaCollectionId = 'collection:core';
    base.figmaVariableId = 'new-base';
    const preview = compileTokenContractPreview({
      contract: createContract(0.125, true),
      existingManifest: manifest,
    });
    expect(
      preview.plan.variablesPlan?.find((plan) => plan.figmaOnly)?.alphaProxyRecovery
        ?.sourceVariableId,
    ).toBe(`variable:${sourcePath}`);
  });
});
