import type {
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaAlphaProxy,
  TokenFigmaBindingManifest,
} from '../contracts';
import { getTokenAtPath } from '../internal/tokens';
import { alphaProxyPlan } from './variables-alpha-proxy';

type PreviousProxy = {
  alphaProxy?: TokenFigmaAlphaProxy;
  dependencyPaths?: string[];
  figmaCollectionId: string;
  figmaVariableId: string;
};

const sourcePathForProxy = (
  contract: TokenContractV1,
  source: string,
  binding: PreviousProxy,
): string | undefined => {
  const knownPath = binding.alphaProxy?.sourcePath ?? binding.dependencyPaths?.[0];
  if (knownPath) return knownPath;
  const candidates = source.startsWith('palette.')
    ? [`core.${source}`, `semantic.${source}`]
    : [source.startsWith('core.') ? source : `semantic.${source}`];
  const existing = candidates.filter((path) => getTokenAtPath(contract, path));
  return existing.length === 1 ? existing[0] : undefined;
};

const sourceVariableId = (
  manifest: TokenFigmaBindingManifest,
  referencePath: string,
  sourceCollectionId: string,
): string => {
  const binding = manifest.variables[referencePath];
  if (!binding) return '';
  const candidates = [
    binding,
    ...(binding.pendingMigrationBindings ?? []),
    ...(binding.compatibilityBindings ?? []),
  ];
  return (
    candidates.find((candidate) => candidate.figmaCollectionId === sourceCollectionId)
      ?.figmaVariableId ?? binding.figmaVariableId
  );
};

const proxyIdentity = (referencePath: string, percent: string | number) =>
  `${referencePath}:${percent}`;

const retainedPlan = (
  contract: TokenContractV1,
  manifest: TokenFigmaBindingManifest,
  binding: PreviousProxy,
  tokenPath: string,
  referencePath: string,
  percent: number,
): TokenCompileVariablePlan | null => {
  // A zero suffix can represent a tiny nonzero multiplier. A positive provisional value
  // lets the native preflight recover it without division by zero or silently rounding it.
  const alpha = binding.alphaProxy?.alpha ?? (percent === 0 ? 1 : percent / 100);
  const plan = alphaProxyPlan(contract, { color: `{${referencePath}}`, alpha }, manifest, percent);
  if (!plan) return null;
  const alphaProxyRecovery = binding.alphaProxy
    ? undefined
    : {
        sourcePath: referencePath,
        sourceVariableId: sourceVariableId(manifest, referencePath, binding.figmaCollectionId),
        helperVariableId: binding.figmaVariableId,
        assumedAlpha: alpha,
      };
  return { ...plan, alphaProxyRecovery, operationId: `variable:${tokenPath}`, tokenPath };
};

/** Preserve direct Figma consumers of helpers whose original collection was removed. */
export const retainedAlphaProxyPlans = (
  contract: TokenContractV1,
  desiredPlans: readonly TokenCompileVariablePlan[],
  manifest?: TokenFigmaBindingManifest,
): TokenCompileVariablePlan[] => {
  if (!manifest) return [];
  const desiredIdentities = new Set(
    desiredPlans.flatMap((plan) =>
      plan.alphaProxy
        ? [proxyIdentity(plan.alphaProxy.sourcePath, Math.round(plan.alphaProxy.alpha * 100))]
        : [],
    ),
  );
  const retained: TokenCompileVariablePlan[] = [];
  const entries: Array<[string, PreviousProxy]> = [
    ...Object.entries(manifest.variables),
    ...Object.entries(manifest.retiredVariables ?? {}),
  ];
  for (const [tokenPath, binding] of entries) {
    const match = /^figma-only\.palette-alpha\.([^.]+)\.(.+)\.(\d+)$/.exec(tokenPath);
    if (!match) continue;
    const [, collection, source, percent] = match;
    if (!collection || !source || !percent || collection === 'core' || collection === 'semantic')
      continue;
    if (contract.modeCollections[collection]) continue;
    const referencePath = sourcePathForProxy(contract, source, binding);
    if (!referencePath) continue;
    const identity = proxyIdentity(referencePath, percent);
    if (desiredIdentities.has(identity)) continue;
    const plan = retainedPlan(
      contract,
      manifest,
      binding,
      tokenPath,
      referencePath,
      Number(percent),
    );
    if (!plan) continue;
    retained.push(plan);
    desiredIdentities.add(identity);
  }
  return retained;
};
