import type { TokenContractV1, TokenLeaf, TokenReferenceValue } from '../contracts';
import { isRecord } from './json';

export type TokenLeafEntry = {
  path: string;
  token: TokenLeaf;
};

export const isTokenLeaf = (value: unknown): value is TokenLeaf => {
  return isRecord(value) && typeof value.type === 'string' && 'value' in value;
};

export const isTokenReferenceValue = (value: unknown): value is TokenReferenceValue => {
  return typeof value === 'string' && /^\{[^{}]+\}$/.test(value);
};

export const extractReferencePath = (value: unknown): string | null => {
  return isTokenReferenceValue(value) ? value.slice(1, -1) : null;
};

export type TokenNumberExpression = {
  operand: number;
  operator: '+' | '-' | '*' | '/';
  referencePath: string;
};

export function applyTokenNumberExpression(
  left: number,
  { operator, operand }: TokenNumberExpression,
): number {
  switch (operator) {
    case '+':
      return left + operand;
    case '-':
      return left - operand;
    case '*':
      return left * operand;
    case '/':
      return left / operand;
  }
}

const numberExpressionPattern =
  /^\{([^{}]+)\}\s*([+*/-])\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$/;

export const parseTokenNumberExpression = (value: unknown): TokenNumberExpression | null => {
  if (typeof value !== 'string') return null;
  const match = numberExpressionPattern.exec(value);
  if (!match) return null;
  const operand = Number(match[3]);
  if (!Number.isFinite(operand)) return null;
  return {
    operand,
    operator: match[2] as TokenNumberExpression['operator'],
    referencePath: match[1] ?? '',
  };
};

export const collectReferencePaths = (value: unknown): string[] => {
  if (isTokenReferenceValue(value)) {
    return [value.slice(1, -1)];
  }

  const expression = parseTokenNumberExpression(value);
  if (expression) return [expression.referencePath];

  if (Array.isArray(value)) {
    return value.flatMap(collectReferencePaths);
  }

  if (!isRecord(value)) {
    return [];
  }

  return Object.values(value).flatMap(collectReferencePaths);
};

export const collectTokenLeafEntries = (
  source: unknown,
  prefix = '',
  options: { includeStyles?: boolean } = {},
): TokenLeafEntry[] => {
  if (isTokenLeaf(source)) {
    return [{ path: prefix, token: source }];
  }

  if (!isRecord(source) || Array.isArray(source)) {
    return [];
  }

  if (!options.includeStyles && prefix.startsWith('semantic.styles.')) {
    return [];
  }

  return Object.entries(source).flatMap(([key, value]) => {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    return collectTokenLeafEntries(value, nextPath, options);
  });
};

export const getTokenAtPath = (contract: TokenContractV1, path: string): TokenLeaf | null => {
  const value = path.split('.').reduce<unknown>((current, part) => {
    if (!isRecord(current)) {
      return undefined;
    }
    return current[part];
  }, contract);

  return isTokenLeaf(value) ? value : null;
};

export const toModeList = (contract: TokenContractV1, collection: string): string[] => {
  if (collection === 'core' || collection === 'semantic') {
    return ['value'];
  }

  return contract.modeCollections[collection]?.modes ?? ['value'];
};

export const resolveDefaultMode = (contract: TokenContractV1, collection: string): string => {
  if (collection === 'core' || collection === 'semantic') {
    return 'value';
  }

  return toModeList(contract, collection)[0] ?? 'value';
};
