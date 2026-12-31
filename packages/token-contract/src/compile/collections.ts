import type {
  TokenCompileCollectionPlan,
  TokenCompileRemovedCollectionPlan,
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenContractValidationIssue,
  TokenFigmaBindingCollection,
  TokenFigmaBindingManifest,
} from '../contracts';
import { isRecord } from '../internal/json';
import { resolveDefaultMode, toModeList } from '../internal/tokens';

const removedCollectionSources = (
  contract: TokenContractV1,
  manifest?: TokenFigmaBindingManifest,
): Array<{ name: string; sourceMode: string; binding: TokenFigmaBindingCollection }> =>
  Object.entries(contract.metadata?.collectionMigrations ?? {}).flatMap(([name, migration]) => {
    const binding = manifest?.collections[name];
    if (
      !isRecord(migration) ||
      migration.targetCollection !== 'core' ||
      typeof migration.sourceMode !== 'string' ||
      name === 'core' ||
      name === 'semantic' ||
      contract.modeCollections[name] ||
      !binding?.figmaCollectionId
    )
      return [];
    return [{ name, sourceMode: migration.sourceMode, binding }];
  });

export const collectRemovedCollectionIssues = (
  contract: TokenContractV1,
  manifest?: TokenFigmaBindingManifest,
): TokenContractValidationIssue[] =>
  removedCollectionSources(contract, manifest).flatMap(({ name, sourceMode, binding }) =>
    binding.modeIdsByName[sourceMode]
      ? []
      : [
          {
            code: 'STALE_FIGMA_BINDING' as const,
            path: `metadata.collectionMigrations.${name}.sourceMode`,
            message: `Cannot migrate ${name}: selected mode "${sourceMode}" has no saved Figma mode binding. Restore the collection and apply its mode changes before deleting it.`,
            severity: 'error' as const,
          },
        ],
  );

const protectedVariableIds = (
  manifest: TokenFigmaBindingManifest | undefined,
  sourceCollectionId: string,
): string[] => {
  const bindings = Object.values(manifest?.variables ?? {}).flatMap((binding) => [
    binding,
    ...(binding.compatibilityBindings ?? []),
    ...(binding.pendingMigrationBindings ?? []),
  ]);
  bindings.push(...Object.values(manifest?.retiredVariables ?? {}));
  return [
    ...new Set(
      bindings
        .filter(
          (binding) => binding.figmaCollectionId === sourceCollectionId && binding.figmaVariableId,
        )
        .map((binding) => binding.figmaVariableId),
    ),
  ].sort();
};

export const collectRemovedCollectionPlans = (
  contract: TokenContractV1,
  manifest?: TokenFigmaBindingManifest,
): TokenCompileRemovedCollectionPlan[] =>
  removedCollectionSources(contract, manifest).flatMap(({ sourceMode, binding }) => {
    const sourceModeId = binding.modeIdsByName[sourceMode];
    if (!sourceModeId) return [];
    return [
      {
        protectedVariableIds: protectedVariableIds(manifest, binding.figmaCollectionId),
        sourceCollectionId: binding.figmaCollectionId,
        sourceCollectionName: binding.collectionName,
        sourceModeId,
        sourceModeName: sourceMode,
        targetCollectionName: 'core' as const,
        targetCollectionId: manifest?.collections.core?.figmaCollectionId,
      },
    ];
  });

export const collectCollectionPlans = (
  contract: TokenContractV1,
  variablesPlan: readonly TokenCompileVariablePlan[],
  existingManifest?: TokenFigmaBindingManifest,
): TokenCompileCollectionPlan[] => {
  const needsMigrationTarget = collectRemovedCollectionPlans(contract, existingManifest).length > 0;
  const keys = ['core', 'semantic', ...Object.keys(contract.modeCollections)].filter(
    (key, index, all) => {
      return (
        all.indexOf(key) === index &&
        ((key === 'core' && needsMigrationTarget) ||
          variablesPlan.some((plan) => plan.collectionKey === key))
      );
    },
  );
  return keys.map((collectionKey) => {
    const modes = toModeList(contract, collectionKey);
    const binding = existingManifest?.collections[collectionKey];
    const removedModeIds = (binding?.managedModes ?? []).flatMap((name) => {
      const id = binding?.modeIdsByName[name];
      return id && !modes.includes(name) ? [id] : [];
    });
    return {
      collectionKey,
      collectionName: collectionKey,
      contractPath:
        collectionKey === 'core' || collectionKey === 'semantic'
          ? collectionKey
          : `modeCollections.${collectionKey}`,
      defaultMode: resolveDefaultMode(contract, collectionKey),
      existingCollectionId: existingManifest?.collections[collectionKey]?.figmaCollectionId,
      modes,
      operationId: `collection:${collectionKey}`,
      ...(removedModeIds.length > 0 && { removedModeIds }),
    };
  });
};
