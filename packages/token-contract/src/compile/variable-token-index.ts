import type { TokenContractV1, TokenLeaf } from '../contracts';
import { collectTokenLeafEntries } from '../internal/tokens';
import { isSupportedVariableToken } from './helpers';
import { expressionDependencyPaths } from './number-expressions';

export type VariableTokenEntry = {
  path: string;
  referencePaths: string[];
  token: TokenLeaf;
};

const matchesChangedPath = (path: string, changedPaths?: readonly string[]): boolean => {
  if (!changedPaths || changedPaths.length === 0) return true;
  return changedPaths.some(
    (changedPath) =>
      path === changedPath ||
      path.startsWith(`${changedPath}.`) ||
      changedPath.startsWith(`${path}.`),
  );
};

const isVariableTokenPath = (path: string, token: TokenLeaf): boolean =>
  !(
    path.startsWith('service.') ||
    !isSupportedVariableToken(token) ||
    path.includes('.background-style') ||
    path.includes('.color-style') ||
    path.includes('.effect-style') ||
    path.includes('.layout-grid-style')
  );

export const collectVariableTokenEntries = (contract: TokenContractV1): VariableTokenEntry[] =>
  collectTokenLeafEntries(contract)
    .filter(({ path, token }) => isVariableTokenPath(path, token))
    .map(({ path, token }) => ({
      path,
      referencePaths: expressionDependencyPaths(contract, token),
      token,
    }));

export const selectVariableTokenEntries = (
  entries: readonly VariableTokenEntry[],
  changedPaths?: readonly string[],
): VariableTokenEntry[] => {
  if (!changedPaths || changedPaths.length === 0) return [...entries];
  return entries.filter(
    (entry) =>
      matchesChangedPath(entry.path, changedPaths) ||
      entry.referencePaths.some((path) => matchesChangedPath(path, changedPaths)),
  );
};
