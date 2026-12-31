import type {
  TokenColorCompositeValue,
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaBindingManifest,
  TokenLeaf,
  TokenVariableValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import { extractReferencePath, getTokenAtPath, toModeList } from '../internal/tokens';
import { resolveReferencedCollection, resolveReferenceVariableName } from './helpers';
import { isColorCompositeValue, parseColorValue, resolveNumberTokenValue } from './variable-values';
import { createVariablePlan } from './variables-mode-plan';

type TokenModesValue = Extract<TokenLeaf, { type: 'modes' }>['value'];
const isNestedModes = (value: unknown): value is TokenModesValue =>
  isRecord(value) && typeof value.collection === 'string' && isRecord(value.values);

const collectColorCompositeValues = (value: unknown): TokenColorCompositeValue[] => {
  if (isColorCompositeValue(value)) {
    return [value];
  }
  if (!isNestedModes(value)) {
    return [];
  }
  return Object.values(value.values).flatMap((nestedValue) =>
    collectColorCompositeValues(nestedValue),
  );
};

export const alphaProxyPlan = (
  contract: TokenContractV1,
  value: TokenColorCompositeValue,
  existingManifest?: TokenFigmaBindingManifest,
  retainedPercent?: number,
): TokenCompileVariablePlan | null => {
  const referencePath = extractReferencePath(value.color);
  if (!referencePath) {
    return null;
  }
  const alpha = resolveNumberTokenValue(contract, value.alpha);
  if (alpha === null) {
    return null;
  }
  const percent = retainedPercent ?? Math.round(alpha * 100);
  if (percent >= 100) {
    return null;
  }
  const collectionKey = resolveReferencedCollection(contract, referencePath);
  const proxyPath = `figma-only.palette-alpha.${collectionKey}.${referencePath
    .replace(/^core\.palette\./, 'palette.')
    .replace(/^semantic\./, '')}.${percent}`;
  const proxyToken: TokenLeaf = { type: 'color', value: value.color };
  const valuesByMode = alphaProxyValuesByMode(contract, collectionKey, referencePath, alpha);
  if (!valuesByMode) {
    return null;
  }
  const plan = createVariablePlan({
    collectionKey,
    contract,
    dependencyPaths: [referencePath],
    existingManifest,
    figmaOnly: true,
    materialized: true,
    token: proxyToken,
    tokenPath: proxyPath,
    valuesByMode,
    variableName: `${resolveReferenceVariableName(referencePath)}/${percent}`,
  });
  return { ...plan, alphaProxy: { sourcePath: referencePath, alpha } };
};

export const alphaProxyPlans = (
  contract: TokenContractV1,
  token: TokenLeaf,
  existingManifest?: TokenFigmaBindingManifest,
): TokenCompileVariablePlan[] => {
  const composites =
    token.type === 'color'
      ? collectColorCompositeValues(token.value)
      : token.type === 'modes'
        ? collectColorCompositeValues(token.value)
        : [];
  const plans = composites
    .map((value) => alphaProxyPlan(contract, value, existingManifest))
    .filter((plan): plan is TokenCompileVariablePlan => plan !== null);
  return [...new Map(plans.map((plan) => [plan.tokenPath, plan])).values()];
};

const applyAlphaToColor = (value: TokenVariableValue, alpha: number): TokenVariableValue | null => {
  if (typeof value !== 'object' || value === null || value.type !== 'color') {
    return null;
  }

  return {
    ...value,
    a: (value.a ?? 1) * alpha,
  };
};

const resolveColorVariableValueForMode = (
  contract: TokenContractV1,
  referencePath: string,
  mode: string,
  seenPaths = new Set<string>(),
): TokenVariableValue | null => {
  if (seenPaths.has(referencePath)) {
    return null;
  }
  seenPaths.add(referencePath);

  const token = getTokenAtPath(contract, referencePath);
  if (!token) {
    return null;
  }

  const rawValue =
    token.type === 'modes' && token.value.valueType === 'color'
      ? (token.value.values[mode] ?? Object.values(token.value.values)[0])
      : token.type === 'color'
        ? token.value
        : undefined;
  if (isColorCompositeValue(rawValue)) {
    const nestedReferencePath = extractReferencePath(rawValue.color);
    const nestedColor = nestedReferencePath
      ? resolveColorVariableValueForMode(contract, nestedReferencePath, mode, seenPaths)
      : parseColorValue(rawValue.color);
    const alpha = resolveNumberTokenValue(contract, rawValue.alpha);
    return nestedColor && alpha !== null ? applyAlphaToColor(nestedColor, alpha) : null;
  }

  const nestedReferencePath = extractReferencePath(rawValue);
  if (nestedReferencePath) {
    return resolveColorVariableValueForMode(contract, nestedReferencePath, mode, seenPaths);
  }

  return typeof rawValue === 'string' ? parseColorValue(rawValue) : null;
};

const alphaProxyValuesByMode = (
  contract: TokenContractV1,
  collectionKey: string,
  referencePath: string,
  alpha: number,
): Record<string, TokenVariableValue> | null => {
  const entries = toModeList(contract, collectionKey).map((mode) => {
    const color = resolveColorVariableValueForMode(contract, referencePath, mode);
    const value = color ? applyAlphaToColor(color, alpha) : null;
    return [mode, value] as const;
  });

  if (entries.some(([, value]) => value === null)) {
    return null;
  }

  return Object.fromEntries(entries) as Record<string, TokenVariableValue>;
};
