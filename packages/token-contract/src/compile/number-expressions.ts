import type { TokenContractV1, TokenLeaf, TokenModesValue } from '../contracts';
import { isRecord } from '../internal/json';
import {
  collectReferencePaths,
  getTokenAtPath,
  parseTokenNumberExpression,
} from '../internal/tokens';
import { createTokenValueResolver, getTokenModeCollections } from '../resolution';

const hasExpression = (value: unknown): boolean =>
  !!parseTokenNumberExpression(value) ||
  (isRecord(value) && Object.values(value).some(hasExpression));

/** Arithmetic must be recomputed when any source behind an alias changes. */
export const expressionDependencyPaths = (
  contract: TokenContractV1,
  token: TokenLeaf,
): string[] => {
  const direct = collectReferencePaths(token.value);
  if (!hasExpression(token.value)) return direct;
  const dependencies = new Set<string>();
  const visit = (path: string): void => {
    if (dependencies.has(path)) return;
    dependencies.add(path);
    const target = getTokenAtPath(contract, path);
    if (target) for (const reference of collectReferencePaths(target.value)) visit(reference);
  };
  for (const path of direct) visit(path);
  return [...dependencies];
};

/** Figma has no arithmetic aliases: preserve dependencies while materializing each mode. */
export const materializeNumberExpression = (
  contract: TokenContractV1,
  path: string,
  token: TokenLeaf,
): { token: TokenLeaf; materialized: boolean } => {
  if ((token.type !== 'number' && token.type !== 'modes') || !hasExpression(token.value))
    return { token, materialized: false };
  const resolve = createTokenValueResolver(contract);
  const collections = getTokenModeCollections(contract, path);
  const numericValue = (modes: Record<string, string>): number => {
    const result = resolve(path, modes);
    // Invalid expressions are blocked by validation; keep an invalid preview structurally numeric.
    return typeof result.value === 'number' && Number.isFinite(result.value) ? result.value : 0;
  };
  const modesValue = (index: number, context: Record<string, string>): TokenModesValue => {
    const collection = collections[index] ?? '';
    const nested = index < collections.length - 1;
    return {
      collection,
      valueType: nested ? 'modes' : 'number',
      values: Object.fromEntries(
        (contract.modeCollections[collection]?.modes ?? []).map((mode) => {
          const selected = { ...context, [collection]: mode };
          return [mode, nested ? modesValue(index + 1, selected) : numericValue(selected)];
        }),
      ),
    };
  };
  return {
    materialized: true,
    token: collections.length
      ? { type: 'modes', value: modesValue(0, {}), description: token.description }
      : { type: 'number', value: numericValue({}), description: token.description },
  };
};
