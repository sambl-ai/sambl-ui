import type {
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLeaf,
  TokenModesValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import {
  applyTokenNumberExpression,
  extractReferencePath,
  getTokenAtPath,
  parseTokenNumberExpression,
  toModeList,
} from '../internal/tokens';

export type ResolvedTokenValue =
  boolean | number | string | { [property: string]: ResolvedTokenValue };

export type TokenValueResolution = {
  value?: ResolvedTokenValue;
  issues: TokenContractValidationIssue[];
};

export type TokenValueResolver = (
  path: string,
  modes?: Readonly<Record<string, string>>,
) => TokenValueResolution;

const issue = (
  path: string,
  code: TokenContractValidationIssue['code'],
  message: string,
): TokenContractValidationIssue => ({ code, message, path, severity: 'error' });

const isModesValue = (value: unknown): value is TokenModesValue =>
  isRecord(value) && typeof value.collection === 'string' && isRecord(value.values);

const evaluateExpression = (
  value: string,
  resolvePath: (path: string) => ResolvedTokenValue | undefined,
  issues: TokenContractValidationIssue[],
  path: string,
): ResolvedTokenValue | undefined => {
  const expression = parseTokenNumberExpression(value);
  if (!expression) return undefined;
  const left = resolvePath(expression.referencePath);
  const right = expression.operand;
  if (typeof left !== 'number' || !Number.isFinite(right)) {
    issues.push(issue(path, 'TYPE_MISMATCH', 'Number expression requires numeric operands'));
    return undefined;
  }
  const result = applyTokenNumberExpression(left, expression);
  if (!Number.isFinite(result)) {
    issues.push(issue(path, 'TYPE_MISMATCH', 'Number expression result must be finite'));
    return undefined;
  }
  return result;
};

const collectValueReferences = (value: unknown): string[] => {
  if (typeof value === 'string') {
    const path = extractReferencePath(value) ?? parseTokenNumberExpression(value)?.referencePath;
    return path ? [path] : [];
  }
  if (Array.isArray(value)) return value.flatMap(collectValueReferences);
  if (!isRecord(value)) return [];
  return Object.values(value).flatMap(collectValueReferences);
};

const normalizeColorComposite = (
  value: ResolvedTokenValue | undefined,
): ResolvedTokenValue | undefined => {
  if (!isRecord(value) || !isRecord(value.color) || typeof value.alpha !== 'number') return value;
  const nested = value.color;
  return typeof nested.color === 'string' && typeof nested.alpha === 'number'
    ? { color: nested.color, alpha: nested.alpha * value.alpha }
    : value;
};

/** Ordered effective mode domains, including aliases and composite field references. */
export const getTokenModeCollections = (contract: TokenContractV1, path: string): string[] => {
  const collections: string[] = [];
  const seenPaths = new Set<string>();
  const visitValue = (value: unknown): void => {
    if (isModesValue(value)) {
      if (!collections.includes(value.collection)) collections.push(value.collection);
      for (const branch of Object.values(value.values)) visitValue(branch);
      return;
    }
    for (const reference of collectValueReferences(value)) visitPath(reference);
  };
  const visitPath = (tokenPath: string): void => {
    if (seenPaths.has(tokenPath)) return;
    seenPaths.add(tokenPath);
    const token = getTokenAtPath(contract, tokenPath);
    if (token) visitValue(token.value);
  };
  visitPath(path);
  return collections;
};

/** Resolves a token path to a value for a concrete mode context. */
export const createTokenValueResolver =
  (contract: TokenContractV1): TokenValueResolver =>
  (path, modes = {}) => {
    const issues: TokenContractValidationIssue[] = [];
    const active = new Set<string>();
    const resolvePath = (tokenPath: string): ResolvedTokenValue | undefined => {
      if (active.has(tokenPath)) {
        issues.push(issue(tokenPath, 'CYCLE_DETECTED', `Reference cycle at ${tokenPath}`));
        return undefined;
      }
      const token = getTokenAtPath(contract, tokenPath);
      if (!token) {
        issues.push(issue(tokenPath, 'REF_NOT_FOUND', `Token ${tokenPath} does not exist`));
        return undefined;
      }
      active.add(tokenPath);
      const value = resolveToken(token, tokenPath);
      active.delete(tokenPath);
      return value;
    };
    const resolveRaw = (raw: unknown, rawPath: string): ResolvedTokenValue | undefined => {
      if (typeof raw === 'string') {
        const reference = extractReferencePath(raw);
        if (reference) return resolvePath(reference);
        if (parseTokenNumberExpression(raw))
          return evaluateExpression(raw, resolvePath, issues, rawPath);
        return raw;
      }
      if (typeof raw === 'boolean' || typeof raw === 'number') return raw;
      if (!isRecord(raw)) {
        issues.push(issue(rawPath, 'TYPE_MISMATCH', 'Token value must be scalar or composite'));
        return undefined;
      }
      const result: Record<string, ResolvedTokenValue> = {};
      for (const [key, child] of Object.entries(raw)) {
        const resolved = resolveRaw(child, `${rawPath}.${key}`);
        if (resolved !== undefined) result[key] = resolved;
      }
      return result;
    };
    const resolveModes = (
      value: TokenModesValue,
      modePath: string,
    ): ResolvedTokenValue | undefined => {
      const mode = modes[value.collection] ?? toModeList(contract, value.collection)[0];
      if (!mode || !Object.hasOwn(value.values, mode)) {
        issues.push(
          issue(
            modePath,
            'MODE_UNSUPPORTED',
            `Mode ${value.collection}.${mode ?? ''} is unavailable`,
          ),
        );
        return undefined;
      }
      const selected = value.values[mode];
      if (value.valueType === 'modes') {
        if (!isModesValue(selected)) {
          issues.push(issue(modePath, 'TYPE_MISMATCH', 'Nested mode branch is invalid'));
          return undefined;
        }
        return resolveModes(selected, `${modePath}.values.${mode}`);
      }
      const resolved = resolveRaw(selected, `${modePath}.values.${mode}`);
      return value.valueType === 'color' ? normalizeColorComposite(resolved) : resolved;
    };
    const resolveToken = (token: TokenLeaf, tokenPath: string): ResolvedTokenValue | undefined => {
      if (token.type === 'modes') return resolveModes(token.value, `${tokenPath}.value`);
      const resolved = resolveRaw(token.value, `${tokenPath}.value`);
      return token.type === 'color' ? normalizeColorComposite(resolved) : resolved;
    };
    const value = resolvePath(path);
    return value === undefined ? { issues } : { value, issues };
  };
