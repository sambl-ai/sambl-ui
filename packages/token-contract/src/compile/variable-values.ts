import type {
  TokenColorCompositeValue,
  TokenContractV1,
  TokenLeaf,
  TokenModesValueType,
  TokenVariableValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import { extractReferencePath, getTokenAtPath } from '../internal/tokens';
import { parseColorLiteral } from '../validation/color';
import {
  resolveReferencedCollection,
  resolveReferenceVariableName,
  tokenVariableName,
} from './helpers';

export const toAliasValue = (
  contract: TokenContractV1,
  referencePath: string,
  collectionName?: string,
): TokenVariableValue => {
  const resolvedCollectionName =
    collectionName ?? resolveReferencedCollection(contract, referencePath);
  const referencedToken = getTokenAtPath(contract, referencePath);

  return {
    collectionName: resolvedCollectionName,
    ref: referencedToken
      ? tokenVariableName(referencePath, resolvedCollectionName, referencedToken, contract)
      : resolveReferenceVariableName(referencePath, resolvedCollectionName),
    type: 'alias',
  };
};

export const parseColorValue = (value: string): TokenVariableValue | null => {
  const parsed = parseColorLiteral(value);
  if (!parsed) {
    return null;
  }

  return {
    ...('a' in parsed ? { a: parsed.a } : {}),
    b: parsed.b,
    g: parsed.g,
    r: parsed.r,
    type: 'color',
  };
};

export const isColorCompositeValue = (value: unknown): value is TokenColorCompositeValue => {
  return isRecord(value) && typeof value.color === 'string' && 'alpha' in value;
};

export const resolveNumberTokenValue = (
  contract: TokenContractV1,
  value: number | string,
  seenPaths = new Set<string>(),
): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const referencePath = extractReferencePath(value);
  if (!referencePath || seenPaths.has(referencePath)) {
    return null;
  }

  seenPaths.add(referencePath);
  const referencedToken = getTokenAtPath(contract, referencePath);
  return referencedToken?.type === 'number'
    ? resolveNumberTokenValue(contract, referencedToken.value, seenPaths)
    : null;
};

export const resolveCompositeColorValue = (
  contract: TokenContractV1,
  value: TokenColorCompositeValue,
): TokenVariableValue | null => {
  const alpha = resolveNumberTokenValue(contract, value.alpha);
  if (alpha === null) {
    return null;
  }

  const colorReference = extractReferencePath(value.color);
  if (colorReference) {
    const collectionName = resolveReferencedCollection(contract, colorReference);
    if (alpha >= 1) {
      return toAliasValue(contract, colorReference, collectionName);
    }
    return {
      collectionName,
      ref: `${resolveReferenceVariableName(colorReference)}/${Math.round(alpha * 100)}`,
      type: 'alias',
    };
  }

  const color = parseColorValue(value.color);
  if (typeof color === 'object' && color !== null && color.type === 'color') {
    return { ...color, a: alpha };
  }

  return null;
};

export const toModeVariableValue = (
  contract: TokenContractV1,
  rawValue: unknown,
  valueType: TokenModesValueType,
): TokenVariableValue => {
  const referencePath = extractReferencePath(rawValue);
  if (referencePath) {
    return toAliasValue(
      contract,
      referencePath,
      resolveReferencedCollection(contract, referencePath),
    );
  }
  if (valueType === 'color' && typeof rawValue === 'string') {
    return parseColorValue(rawValue) ?? rawValue;
  }
  if (valueType === 'color' && isColorCompositeValue(rawValue)) {
    return resolveCompositeColorValue(contract, rawValue) ?? '';
  }
  return rawValue as TokenVariableValue;
};

export const resolvePrimitiveValue = (
  contract: TokenContractV1,
  token: TokenLeaf,
): TokenVariableValue | null => {
  if (
    token.type === 'boolean' ||
    token.type === 'number' ||
    token.type === 'string' ||
    token.type === 'timing'
  ) {
    const referencePath = extractReferencePath(token.value);
    return referencePath
      ? toAliasValue(contract, referencePath, resolveReferencedCollection(contract, referencePath))
      : token.value;
  }

  if (token.type !== 'color') {
    return null;
  }

  const referencePath = extractReferencePath(token.value);
  if (referencePath) {
    return toAliasValue(
      contract,
      referencePath,
      resolveReferencedCollection(contract, referencePath),
    );
  }
  if (typeof token.value === 'string') {
    return parseColorValue(token.value) ?? token.value;
  }
  return isColorCompositeValue(token.value)
    ? resolveCompositeColorValue(contract, token.value)
    : null;
};
