import {
  collectTokenLeafEntries,
  type createTokenValueResolver,
  getTokenModeCollections,
  type TokenContractV1,
  type TokenContractValidationIssue,
} from '@sambl/token-contract';
import { addLabelVariables } from './label-typography';
import { addModeOverride, addScopedToken, type ResolveCssValue } from './scoped-tokens';
import { cssTokenValue, rawTokenValueAt, tokenCategory, tokenVariable } from './token-css';

import { finalTokenType } from './token-type';

export type PandaTokenTree = Record<string, unknown>;
export type PandaTokenResult = {
  tokens: PandaTokenTree;
  semanticTokens: PandaTokenTree;
  globalCss: PandaTokenTree;
  diagnostics: TokenContractValidationIssue[];
};

export const modeConditionName = (collection: string, mode: string): string => {
  const pascal = (value: string): string =>
    value.replace(/(^|-)([a-z])/g, (_, _dash: string, letter: string) => letter.toUpperCase());
  const name = `mode${pascal(collection)}${pascal(mode)}`;
  if (/^[a-zA-Z0-9_-]+$/u.test(name) && !name.startsWith('modeEncoded_')) return name;
  // Condition keys also pass through the recipe selector parser. In particular,
  // an ampersand in an authored label must never turn a key into a CSS selector.
  return (
    'modeEncoded_' +
    Array.from(new TextEncoder().encode(JSON.stringify([collection, mode])), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('')
  );
};

const cssPropertyFor = (categoryName: string): string =>
  ({
    opacity: 'opacity',
    gridColumns: '--sambl-grid-columns',
    fontWeights: 'fontWeight',
    durations: 'transitionDuration',
    shadows: 'boxShadow',
  })[categoryName] ?? 'width';

const semanticModeValue = (
  contract: TokenContractV1,
  collections: string[],
  index: number,
  context: Record<string, string>,
  resolveAt: ResolveCssValue,
): unknown => {
  if (index === collections.length) return resolveAt(context);
  const collection = collections[index];
  if (!collection) return undefined;
  const modes = contract.modeCollections[collection]?.modes ?? [];
  const first = modes[0];
  if (!first) return undefined;
  const result: Record<string, unknown> = {
    base: semanticModeValue(
      contract,
      collections,
      index + 1,
      { ...context, [collection]: first },
      resolveAt,
    ),
  };
  for (const mode of modes.slice(1)) {
    result[`_${modeConditionName(collection, mode)}`] = semanticModeValue(
      contract,
      collections,
      index + 1,
      { ...context, [collection]: mode },
      resolveAt,
    );
  }
  return result;
};

const put = (tree: PandaTokenTree, categoryName: string, path: string, value: unknown): void => {
  tree[categoryName] ??= {};
  let current = tree[categoryName] as Record<string, unknown>;
  const segments = path.split('.');
  for (const segment of segments.slice(0, -1)) {
    current[segment] ??= {};
    current = current[segment] as Record<string, unknown>;
  }
  const last = segments.at(-1);
  if (last) current[last] = { value };
};

/** Every CSS-capable contract leaf is emitted under its full canonical path. */
export const compilePandaTokens = (
  contract: TokenContractV1,
  resolve: ReturnType<typeof createTokenValueResolver>,
  modeSelectors: Record<string, Record<string, string>>,
  mediaOnly = false,
): PandaTokenResult => {
  const tokens: PandaTokenTree = {};
  const semanticTokens: PandaTokenTree = {};
  const globalCss: PandaTokenTree = {};
  const diagnostics: TokenContractValidationIssue[] = [];
  const variableOrigins = new Map<string, string>();
  for (const { path, token } of [...collectTokenLeafEntries(contract)].sort((a, b) =>
    a.path.localeCompare(b.path),
  )) {
    if (!/^(core|semantic|components)\./.test(path)) continue;
    const collections = getTokenModeCollections(contract, path);
    if (mediaOnly && !collections.some((name) => contract.modeCollections[name]?.media)) continue;
    const categoryName = tokenCategory(path, token);
    if (!categoryName) continue;
    const variable = tokenVariable(path, categoryName).slice(4, -1);
    const existing = variableOrigins.get(variable);
    if (existing && existing !== path) {
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path,
        message: `CSS variable ${variable} collides with ${existing}`,
        severity: 'error',
      });
      continue;
    }
    variableOrigins.set(variable, path);
    const baseContext = Object.fromEntries(
      collections.map((collection) => [
        collection,
        contract.modeCollections[collection]?.modes[0] ?? '',
      ]),
    );
    const resolveAt = (context: Record<string, string>): string | number | undefined => {
      const result = resolve(path, context);
      diagnostics.push(...result.issues);
      const property = cssPropertyFor(categoryName);
      const raw = rawTokenValueAt(contract, token, context);
      const value = cssTokenValue(contract, raw, property, finalTokenType(token));
      if (value === undefined) {
        diagnostics.push({
          code: 'TYPE_MISMATCH',
          path,
          message: `Cannot convert ${finalTokenType(token)} to Panda ${categoryName}`,
          severity: 'warning',
        });
      }
      return value;
    };
    if (
      path.startsWith('components.') ||
      collections.length > 1 ||
      collections.some((name) => contract.modeCollections[name]?.media)
    ) {
      addScopedToken(
        contract,
        collections,
        baseContext,
        resolveAt,
        globalCss,
        variable,
        modeSelectors,
        path,
        diagnostics,
      );
      continue;
    }
    if (collections.length === 0) {
      const value = resolveAt(baseContext);
      if (value !== undefined) put(tokens, categoryName, path, value);
      continue;
    }
    const value = semanticModeValue(contract, collections, 0, {}, resolveAt);
    if (value !== undefined) put(semanticTokens, categoryName, path, value);
    const firstValue = resolveAt(baseContext);
    if (firstValue !== undefined)
      addModeOverride(
        globalCss,
        variable,
        firstValue,
        baseContext,
        modeSelectors,
        path,
        diagnostics,
      );
  }
  addLabelVariables(contract, resolve, modeSelectors, mediaOnly, globalCss, diagnostics);
  return { tokens, semanticTokens, globalCss, diagnostics };
};
