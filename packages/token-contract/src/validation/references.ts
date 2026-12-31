import type { TokenContractV1, TokenModesValue } from '../contracts';
import { getValueByPath, isRecord } from '../internal/json';
import { extractReferencePath, isTokenLeaf, parseTokenNumberExpression } from '../internal/tokens';
import { isValidColorLiteral } from './color';

type PrimitiveValueType = Exclude<TokenModesValue['valueType'], 'modes'>;
type ModeContext = Record<string, string>;

const isModesValue = (value: unknown): value is TokenModesValue =>
  isRecord(value) &&
  typeof value.collection === 'string' &&
  typeof value.valueType === 'string' &&
  isRecord(value.values);

const finalModesType = (value: TokenModesValue): PrimitiveValueType | null => {
  if (value.valueType !== 'modes') return value.valueType;
  const nested = (Object.values(value.values) as unknown[]).find(isModesValue);
  return nested ? finalModesType(nested) : null;
};

const literalResolves = (value: unknown, type: PrimitiveValueType): boolean => {
  if (type === 'color') {
    if (typeof value === 'string') return isValidColorLiteral(value);
    return isRecord(value) && typeof value.color === 'string' && isValidColorLiteral(value.color);
  }
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'timing') return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (type === 'boolean') return typeof value === 'boolean';
  if (type === 'string') return typeof value === 'string';
  return isRecord(value);
};

const resolveRawValue = (
  contract: TokenContractV1,
  value: unknown,
  expectedType: PrimitiveValueType,
  context: ModeContext,
  seen: Set<string>,
): boolean => {
  const reference = extractReferencePath(value);
  if (reference) {
    return resolveReferenceValue(contract, reference, expectedType, context, seen);
  }
  const expression = expectedType === 'number' ? parseTokenNumberExpression(value) : null;
  if (expression)
    return (
      !(expression.operator === '/' && expression.operand === 0) &&
      resolveReferenceValue(contract, expression.referencePath, 'number', context, seen)
    );
  if (expectedType === 'color' && isRecord(value)) {
    const colorReference = extractReferencePath(value.color);
    const colorResolves = colorReference
      ? resolveReferenceValue(contract, colorReference, 'color', context, seen)
      : typeof value.color === 'string' && isValidColorLiteral(value.color);
    const alphaReference = extractReferencePath(value.alpha);
    const alphaResolves = alphaReference
      ? resolveReferenceValue(contract, alphaReference, 'number', context, seen)
      : typeof value.alpha === 'number' && Number.isFinite(value.alpha);
    return colorResolves && alphaResolves;
  }
  return literalResolves(value, expectedType);
};

const resolveModesValue = (
  contract: TokenContractV1,
  value: TokenModesValue,
  expectedType: PrimitiveValueType,
  context: ModeContext,
  seen: Set<string>,
): boolean => {
  if (finalModesType(value) !== expectedType) return false;
  const mode =
    context[value.collection] ??
    contract.modeCollections[value.collection]?.modes[0] ??
    Object.keys(value.values)[0];
  if (!mode) return false;
  const rawValue = value.values[mode];
  if (value.valueType === 'modes') {
    return isModesValue(rawValue)
      ? resolveModesValue(contract, rawValue, expectedType, context, seen)
      : false;
  }
  return resolveRawValue(contract, rawValue, expectedType, context, seen);
};

const resolveReferenceValue = (
  contract: TokenContractV1,
  path: string,
  expectedType: PrimitiveValueType,
  context: ModeContext,
  seen: Set<string>,
): boolean => {
  if (seen.has(path)) return false;
  const nextSeen = new Set(seen).add(path);
  const token = getValueByPath(contract, path);
  if (!isTokenLeaf(token)) return false;
  if (token.type === 'modes') {
    return resolveModesValue(contract, token.value, expectedType, context, nextSeen);
  }
  if (token.type !== expectedType) return false;
  return resolveRawValue(contract, token.value, expectedType, context, nextSeen);
};

export const referencedModesValue = (
  contract: TokenContractV1,
  value: unknown,
): TokenModesValue | null => {
  const seen = new Set<string>();
  let referencePath = referencePathFromUnknown(value);
  while (referencePath && !seen.has(referencePath)) {
    seen.add(referencePath);
    const token = getValueByPath(contract, referencePath);
    if (!isTokenLeaf(token)) return null;
    if (token.type === 'modes') return token.value;
    referencePath = referencePathFromUnknown(token.value);
  }
  return null;
};

export const referencePathFromUnknown = (value: unknown): string | null =>
  extractReferencePath(value) ?? (isRecord(value) ? extractReferencePath(value.color) : null);

export const referenceHasResolvedValue = (
  contract: TokenContractV1,
  path: string,
  expectedType: PrimitiveValueType,
  context: ModeContext = {},
): boolean => resolveReferenceValue(contract, path, expectedType, context, new Set<string>());
