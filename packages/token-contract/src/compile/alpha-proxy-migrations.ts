import type {
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaAlphaProxy,
  TokenFigmaBindingManifest,
} from '../contracts';

type SourceBinding = { figmaCollectionId: string; figmaVariableId: string };
type PreviousBinding = SourceBinding & {
  alphaProxy?: TokenFigmaAlphaProxy;
  compatibilityBindings?: SourceBinding[];
  dependencyPaths?: string[];
  pendingMigrationBindings?: SourceBinding[];
};
type ProxySources = Map<
  string,
  Array<SourceBinding & { referencePath?: string; tokenPath: string }>
>;

export const alphaProxyIdentity = (tokenPath: string): string | undefined =>
  /^figma-only\.palette-alpha\.[^.]+\.(.+)$/.exec(tokenPath)?.[1];

const collectProxySources = (manifest: TokenFigmaBindingManifest): ProxySources => {
  const sources: ProxySources = new Map();
  const entries: Array<[string, PreviousBinding]> = [
    ...Object.entries(manifest.variables),
    ...Object.entries(manifest.retiredVariables ?? {}),
  ];
  for (const [tokenPath, binding] of entries) {
    const identity = alphaProxyIdentity(tokenPath);
    if (!identity) continue;
    const bindings = [
      binding,
      ...(binding.compatibilityBindings ?? []),
      ...(binding.pendingMigrationBindings ?? []),
    ];
    const existing = sources.get(identity) ?? [];
    for (const source of bindings) {
      if (source.figmaVariableId && source.figmaCollectionId)
        existing.push({
          figmaCollectionId: source.figmaCollectionId,
          figmaVariableId: source.figmaVariableId,
          referencePath: binding.alphaProxy?.sourcePath ?? binding.dependencyPaths?.[0],
          tokenPath,
        });
    }
    sources.set(identity, existing);
  }
  return sources;
};

const withProxySources = (
  plan: TokenCompileVariablePlan,
  sources: ProxySources,
  activePaths: ReadonlySet<string>,
  referencesByIdentity: ReadonlyMap<string, ReadonlySet<string>>,
  activeCollections: ReadonlySet<string>,
): TokenCompileVariablePlan => {
  if (!plan.figmaOnly || !plan.materialized) return plan;
  const identity = alphaProxyIdentity(plan.tokenPath);
  if (!identity) return plan;
  const previous = (sources.get(identity) ?? []).filter(
    (source) =>
      (source.tokenPath !== plan.tokenPath || !plan.existingVariableId) &&
      source.figmaVariableId !== plan.existingVariableId &&
      (!activePaths.has(source.tokenPath) || source.tokenPath === plan.tokenPath) &&
      (source.referencePath
        ? plan.dependencyPaths.includes(source.referencePath)
        : referencesByIdentity.get(identity)?.size === 1 &&
          !activeCollections.has(source.tokenPath.split('.')[2] ?? '')),
  );
  const primary = plan.existingVariableId ? undefined : previous[0];
  const collectionMigration =
    plan.collectionMigration ??
    (primary && primary.figmaCollectionId !== plan.existingCollectionId
      ? { sourceCollectionId: primary.figmaCollectionId, sourceVariableId: primary.figmaVariableId }
      : undefined);
  const pending = new Map(
    [...(plan.pendingMigrationBindings ?? []), ...previous]
      .filter((source) => source.figmaVariableId !== primary?.figmaVariableId)
      .map((source) => [
        source.figmaVariableId,
        { figmaCollectionId: source.figmaCollectionId, figmaVariableId: source.figmaVariableId },
      ]),
  );
  if (!primary && pending.size === 0) return plan;
  const tokenPath =
    primary && primary.figmaCollectionId === plan.existingCollectionId
      ? primary.tokenPath
      : plan.tokenPath;
  return {
    ...plan,
    collectionMigration,
    existingVariableId: plan.existingVariableId ?? primary?.figmaVariableId,
    pendingMigrationBindings: pending.size ? [...pending.values()] : plan.pendingMigrationBindings,
    operationId: `variable:${tokenPath}`,
    tokenPath,
  };
};

/** A collection is part of a generated path, but not of the source color/opacity identity. */
export const attachAlphaProxyMigrationSources = (
  plans: TokenCompileVariablePlan[],
  contract: TokenContractV1,
  manifest?: TokenFigmaBindingManifest,
): TokenCompileVariablePlan[] => {
  if (!manifest) return plans;
  const sources = collectProxySources(manifest);
  const activePaths = new Set(plans.map((plan) => plan.tokenPath));
  const activeCollections = new Set(['core', 'semantic', ...Object.keys(contract.modeCollections)]);
  const referencesByIdentity = new Map<string, Set<string>>();
  for (const plan of plans) {
    const identity = alphaProxyIdentity(plan.tokenPath);
    if (!identity) continue;
    const references = referencesByIdentity.get(identity) ?? new Set<string>();
    for (const path of plan.dependencyPaths) references.add(path);
    referencesByIdentity.set(identity, references);
  }
  return plans.map((plan) =>
    withProxySources(plan, sources, activePaths, referencesByIdentity, activeCollections),
  );
};
