import type {
  TokenCompilePlan,
  TokenCompileVariablePlan,
  TokenFigmaBindingManifest,
} from '../contracts';

/** Only a complete projection can prove that a previously owned token was removed. */
export const collectRetiredVariables = (
  manifest: TokenFigmaBindingManifest | undefined,
  variablesPlan: readonly TokenCompileVariablePlan[],
  completeProjection: boolean,
): NonNullable<TokenCompilePlan['retiredVariables']> => {
  const activePaths = new Set(variablesPlan.map((plan) => plan.tokenPath));
  const retired: NonNullable<TokenCompilePlan['retiredVariables']> = Object.entries(
    manifest?.retiredVariables ?? {},
  )
    .filter(([path]) => !activePaths.has(path))
    .map(([tokenPath, binding]) => ({ ...binding, tokenPath }));
  if (!completeProjection) return retired;

  for (const [tokenPath, binding] of Object.entries(manifest?.variables ?? {})) {
    if (activePaths.has(tokenPath)) continue;
    const sources = new Map(
      [
        binding,
        ...(binding.compatibilityBindings ?? []),
        ...(binding.pendingMigrationBindings ?? []),
      ]
        .filter((source) => source.figmaVariableId && source.figmaCollectionId)
        .map((source) => [source.figmaVariableId, source]),
    );
    for (const source of sources.values()) {
      retired.push({
        figmaCollectionId: source.figmaCollectionId,
        figmaVariableId: source.figmaVariableId,
        managed: true,
        tokenPath,
      });
    }
  }
  return retired;
};
