import type {
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaBindingManifest,
} from '../contracts';
import { toModeList } from '../internal/tokens';
import { attachAlphaProxyMigrationSources } from './alpha-proxy-migrations';
import { retainedAlphaProxyPlans } from './alpha-proxy-retention';
import { resolveCollectionForToken, resolveReferencedCollection } from './helpers';
import { materializeNumberExpression } from './number-expressions';
import {
  collectVariableTokenEntries,
  selectVariableTokenEntries,
  type VariableTokenEntry,
} from './variable-token-index';
import { resolvePrimitiveValue } from './variable-values';
import { alphaProxyPlans } from './variables-alpha-proxy';
import { createVariablePlan, recursiveModePlans, simpleModePlan } from './variables-mode-plan';

type CompileVariableInput = {
  changedPaths?: readonly string[];
  contract: TokenContractV1;
  existingManifest?: TokenFigmaBindingManifest;
  tokenEntries?: readonly VariableTokenEntry[];
};

const matchesChangedPath = (tokenPath: string, changedPaths?: readonly string[]): boolean => {
  if (!changedPaths || changedPaths.length === 0) return true;
  return changedPaths.some(
    (path) =>
      tokenPath === path || tokenPath.startsWith(`${path}.`) || path.startsWith(`${tokenPath}.`),
  );
};

const shouldInclude = (
  tokenPath: string,
  dependencyPaths: string[],
  changedPaths?: readonly string[],
): boolean =>
  matchesChangedPath(tokenPath, changedPaths) ||
  dependencyPaths.some((path) => matchesChangedPath(path, changedPaths));

export const collectVariablePlans = ({
  changedPaths,
  contract,
  existingManifest,
  tokenEntries,
}: CompileVariableInput): TokenCompileVariablePlan[] => {
  const entries = selectVariableTokenEntries(
    tokenEntries ?? collectVariableTokenEntries(contract),
    changedPaths,
  );
  const plans = entries.flatMap(({ path, referencePaths, token: sourceToken }) => {
    const { token, materialized } = materializeNumberExpression(contract, path, sourceToken);
    const plans =
      token.type === 'modes' && token.value.valueType === 'modes'
        ? recursiveModePlans(contract, path, token, existingManifest)
        : token.type === 'modes'
          ? [simpleModePlan(contract, path, token, existingManifest, referencePaths)]
          : [
              (() => {
                const referencePath = referencePaths[0];
                const collectionKey =
                  referencePath && path.startsWith('components.')
                    ? resolveReferencedCollection(contract, referencePath)
                    : referencePath
                      ? resolveReferencedCollection(contract, referencePath)
                      : resolveCollectionForToken(contract, path, token);
                return createVariablePlan({
                  collectionKey,
                  contract,
                  dependencyPaths: referencePaths,
                  existingManifest,
                  token,
                  tokenPath: path,
                  valuesByMode: Object.fromEntries(
                    toModeList(contract, collectionKey).map((mode) => [
                      mode,
                      resolvePrimitiveValue(contract, token) ?? '',
                    ]),
                  ),
                });
              })(),
            ];
    const projected = materialized
      ? plans.map((plan) => ({
          ...plan,
          materialized: true,
          aliasPreserved: false,
          dependencyPaths: [...new Set([...plan.dependencyPaths, ...referencePaths])],
        }))
      : plans;
    return [...projected, ...alphaProxyPlans(contract, token, existingManifest)].filter((plan) =>
      shouldInclude(plan.tokenPath, plan.dependencyPaths, changedPaths),
    );
  });
  const seenProxyPaths = new Set<string>();
  const uniquePlans = plans.filter((plan) => {
    if (!plan.figmaOnly) {
      return true;
    }
    if (seenProxyPaths.has(plan.tokenPath)) {
      return false;
    }
    seenProxyPaths.add(plan.tokenPath);
    return true;
  });
  const retainedPlans = retainedAlphaProxyPlans(contract, uniquePlans, existingManifest).filter(
    (plan) => shouldInclude(plan.tokenPath, plan.dependencyPaths, changedPaths),
  );
  return attachAlphaProxyMigrationSources(
    [...uniquePlans, ...retainedPlans],
    contract,
    existingManifest,
  );
};
