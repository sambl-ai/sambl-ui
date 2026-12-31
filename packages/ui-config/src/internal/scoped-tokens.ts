import type { TokenContractV1, TokenContractValidationIssue } from '@sambl/token-contract';
import { mediaTokenTransitions } from './media-token-transitions';
import { combinedScope, uniformTokenScope } from './token-scopes';

type PandaTokenTree = Record<string, unknown>;
export const contextsFor = (
  contract: TokenContractV1,
  collections: string[],
): Array<Record<string, string>> =>
  collections.reduce<Array<Record<string, string>>>(
    (contexts, collection) =>
      contexts.flatMap((context) =>
        (contract.modeCollections[collection]?.modes ?? []).map((mode) => ({
          ...context,
          [collection]: mode,
        })),
      ),
    [{}],
  );

export const addModeOverride = (
  globalCss: PandaTokenTree,
  variable: string,
  value: string | number,
  context: Record<string, string>,
  selectors: Record<string, Record<string, string>>,
  path: string,
  diagnostics: TokenContractValidationIssue[],
): void => {
  const active = Object.entries(context)
    .map(([collection, mode]) => selectors[collection]?.[mode])
    .filter((selector): selector is string => Boolean(selector));
  const media = active.filter((selector) => selector.startsWith('@media'));
  const ancestors = active.filter((selector) => !selector.startsWith('@media'));
  const scope = ancestors.map((selector) => selector.match(/^(.*?)\s*&$/)?.[1]?.trim());
  if (scope.some((selector) => !selector)) {
    diagnostics.push({
      code: 'SCHEMA_INVALID',
      path,
      message: 'Combined modes require ancestor selectors ending in & or @media selectors',
      severity: 'error',
    });
    return;
  }
  let target = globalCss;
  for (const query of media) {
    target[query] ??= {};
    target = target[query] as PandaTokenTree;
  }
  const selector = combinedScope(scope.filter((part): part is string => Boolean(part)));
  target[selector] ??= {};
  (target[selector] as PandaTokenTree)[variable] = value;
};

export type ResolveCssValue = (context: Record<string, string>) => string | number | undefined;

const selectorContexts = (
  contract: TokenContractV1,
  context: Record<string, string>,
): Array<Record<string, string>> => {
  const defaults = Object.entries(context)
    .filter(([collection, mode]) => contract.modeCollections[collection]?.modes[0] === mode)
    .map(([collection]) => collection);
  return Array.from({ length: 2 ** defaults.length }, (_, mask) =>
    Object.fromEntries(
      Object.entries(context).filter(([collection]) => {
        const index = defaults.indexOf(collection);
        return index < 0 || Boolean(mask & (1 << index));
      }),
    ),
  );
};

export const addScopedToken = (
  contract: TokenContractV1,
  collections: string[],
  baseContext: Record<string, string>,
  resolveAt: ResolveCssValue,
  globalCss: PandaTokenTree,
  variable: string,
  modeSelectors: Record<string, Record<string, string>>,
  path: string,
  diagnostics: TokenContractValidationIssue[],
): void => {
  const resolved = contextsFor(contract, collections).map((context) => ({
    context,
    value: resolveAt(context),
  }));
  const first = resolved[0]?.value;
  if (first !== undefined && resolved.every(({ value }) => value === first)) {
    const selector = uniformTokenScope(collections, modeSelectors, first);
    if (selector) {
      globalCss[selector] ??= {};
      (globalCss[selector] as PandaTokenTree)[variable] = first;
      return;
    }
  }
  if (collections.length > 0) {
    const base = resolveAt(baseContext);
    if (base !== undefined)
      addModeOverride(globalCss, variable, base, {}, modeSelectors, path, diagnostics);
  }
  for (const { context, value } of mediaTokenTransitions(
    contract,
    collections,
    modeSelectors,
    resolved,
  )) {
    if (value !== undefined) {
      for (const selectorContext of selectorContexts(contract, context))
        addModeOverride(
          globalCss,
          variable,
          value,
          selectorContext,
          modeSelectors,
          path,
          diagnostics,
        );
    }
  }
};
