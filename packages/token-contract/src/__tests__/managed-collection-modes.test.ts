import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  createDefaultTokenContract,
  type TokenCompileCollectionPlan,
  type TokenFigmaBindingManifest,
} from '..';
import { collectCollectionPlans } from '../compile/collections';

const original = createDefaultTokenContract();
const preview = compileTokenContractPreview({ contract: original });
const initialPlan = preview.plan.collectionsPlan?.find((plan) => plan.collectionKey === 'theme');
if (!initialPlan) throw new Error('Missing theme collection fixture');
const themePlan = initialPlan;

const commitCollection = (
  plan: TokenCompileCollectionPlan,
  modeIdsByName: Record<string, string>,
  existingManifest?: TokenFigmaBindingManifest,
  collectionId = 'collection:theme',
) =>
  commitTokenFigmaBindingManifest({
    currentRevisionId: 'revision',
    existingManifest,
    projectId: 'project',
    payload: {
      collectionsPlan: [plan],
      compilePlanId: preview.plan.compilePlanId,
      contractRevisionId: 'revision',
      fileKey: 'file',
      operationResults: [
        { collectionId, modeIdsByName, operationId: plan.operationId, status: 'updated' },
      ],
    },
  }).manifest;

const planWithoutDark = (manifest: TokenFigmaBindingManifest) => {
  const contract = structuredClone(original);
  contract.modeCollections.theme.modes = ['light'];
  return collectCollectionPlans(contract, preview.plan.variablesPlan ?? [], manifest).find(
    (plan) => plan.collectionKey === 'theme',
  );
};

describe('managed collection mode provenance', () => {
  it('tracks only authored modes and removes only their known native IDs', () => {
    const manifest = commitCollection(themePlan, {
      light: 'mode:light',
      dark: 'mode:dark',
      unmanaged: 'mode:unmanaged',
    });

    expect(manifest.collections.theme.managedModes).toEqual(['light', 'dark']);
    expect(planWithoutDark(manifest)?.removedModeIds).toEqual(['mode:dark']);
    expect(manifest.collections.theme.modeIdsByName.unmanaged).toBe('mode:unmanaged');
  });

  it('does not infer destructive ownership from legacy native mode maps', () => {
    const manifest = commitCollection(themePlan, { light: 'mode:light', dark: 'mode:dark' });
    delete manifest.collections.theme.managedModes;

    expect(planWithoutDark(manifest)?.removedModeIds).toBeUndefined();
  });

  it('retains ownership for retry when a removed managed mode remains native', () => {
    const modeIdsByName = { light: 'mode:light', dark: 'mode:dark', unmanaged: 'mode:unmanaged' };
    const originalManifest = commitCollection(themePlan, modeIdsByName);
    const nextPlan = { ...themePlan, modes: ['light'] };
    const incomplete = commitCollection(nextPlan, modeIdsByName, originalManifest);

    expect(incomplete.collections.theme.managedModes).toEqual(['light', 'dark']);
    expect(planWithoutDark(incomplete)?.removedModeIds).toEqual(['mode:dark']);
    const completed = commitCollection(
      nextPlan,
      { light: 'mode:light', unmanaged: 'mode:unmanaged' },
      incomplete,
    );
    expect(completed.collections.theme.managedModes).toEqual(['light']);
    expect(planWithoutDark(completed)?.removedModeIds).toBeUndefined();
  });

  it('never transfers stale ownership to a replacement native collection', () => {
    const originalManifest = commitCollection(themePlan, { light: 'old:light', dark: 'old:dark' });
    const replacement = commitCollection(
      { ...themePlan, modes: ['light'] },
      { light: 'new:light', dark: 'new:dark' },
      originalManifest,
      'collection:replacement',
    );

    expect(replacement.collections.theme.managedModes).toEqual(['light']);
    expect(planWithoutDark(replacement)?.removedModeIds).toBeUndefined();
  });
});
