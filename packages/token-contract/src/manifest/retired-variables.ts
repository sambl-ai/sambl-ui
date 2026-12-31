import type {
  TokenContractValidationIssue,
  TokenFigmaBindingManifest,
  TokenFigmaBindingManifestCommitRequest,
} from '../contracts';

type RetirementResults = NonNullable<
  TokenFigmaBindingManifestCommitRequest['retiredVariableResults']
>;

const commitRemovedTokenResults = (
  manifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): void => {
  const activePaths = new Set(payload.variablesPlan?.map((plan) => plan.tokenPath));
  const removedIdsByPath = new Map<string, Set<string>>();
  for (const result of payload.retiredVariableResults ?? []) {
    if (result.status === 'in-use') continue;
    const ids = removedIdsByPath.get(result.tokenPath) ?? new Set<string>();
    ids.add(result.variableId);
    removedIdsByPath.set(result.tokenPath, ids);
  }
  for (const [tokenPath, removedIds] of removedIdsByPath) {
    const binding = manifest.variables[tokenPath];
    if (!binding || activePaths.has(tokenPath)) continue;
    const sources = [
      binding,
      ...(binding.compatibilityBindings ?? []),
      ...(binding.pendingMigrationBindings ?? []),
    ];
    if (sources.every((source) => removedIds.has(source.figmaVariableId))) {
      delete manifest.variables[tokenPath];
      continue;
    }
    // Retain the primary identity until every migration source has also been removed.
    manifest.variables[tokenPath] = {
      ...binding,
      compatibilityBindings: binding.compatibilityBindings?.filter(
        (source) => !removedIds.has(source.figmaVariableId),
      ),
      pendingMigrationBindings: binding.pendingMigrationBindings?.filter(
        (source) => !removedIds.has(source.figmaVariableId),
      ),
    };
  }
};

const warnAboutBlockedResults = (
  results: RetirementResults,
  knownIds: ReadonlySet<string>,
): TokenContractValidationIssue[] =>
  results
    .filter((result) => result.status === 'in-use' && knownIds.has(result.variableId))
    .map((result) => ({
      code: 'STALE_FIGMA_BINDING',
      message: `Figma variable "${result.variableId}" remains in use or could not be safely deleted; cleanup will be retried`,
      path: result.tokenPath,
      severity: 'warning',
    }));

export const commitRetiredVariableResults = (
  manifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): TokenContractValidationIssue[] => {
  const retiredVariables = { ...manifest.retiredVariables };
  const knownIds = new Set(
    Object.values(retiredVariables).map((binding) => binding.figmaVariableId),
  );
  for (const binding of Object.values(manifest.variables)) {
    knownIds.add(binding.figmaVariableId);
    for (const source of [
      ...(binding.compatibilityBindings ?? []),
      ...(binding.pendingMigrationBindings ?? []),
    ])
      knownIds.add(source.figmaVariableId);
  }
  for (const result of payload.retiredVariableResults ?? []) {
    const binding = retiredVariables[result.tokenPath];
    if (!binding || binding.figmaVariableId !== result.variableId) continue;
    if (result.status === 'deleted' || result.status === 'missing')
      delete retiredVariables[result.tokenPath];
  }
  manifest.retiredVariables = retiredVariables;
  commitRemovedTokenResults(manifest, payload);
  const warnings = warnAboutBlockedResults(payload.retiredVariableResults ?? [], knownIds);
  const activePaths = new Set(payload.variablesPlan?.map((plan) => plan.tokenPath));
  const fullReconciliation =
    payload.commitScope === 'full-reconciliation' ||
    (!payload.commitScope && payload.appliedAllOperations !== false);
  if (
    warnings.length ||
    (fullReconciliation && Object.keys(manifest.variables).some((path) => !activePaths.has(path)))
  )
    manifest.hasUnappliedOperations = true;
  return warnings;
};
