import type {
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLeaf,
  TokenModesValue,
} from '../contracts';
import { cloneJsonValue, getValueByPath, isRecord } from '../internal/json';
import { extractReferencePath, isTokenLeaf } from '../internal/tokens';

export type ExpandedTokenContract = {
  contract: TokenContractV1;
  issues: TokenContractValidationIssue[];
};

const issue = (path: string, message: string): TokenContractValidationIssue => ({
  code: 'SCHEMA_INVALID',
  message,
  path,
  severity: 'error',
});

const finalModeType = (value: TokenModesValue): Exclude<TokenLeaf['type'], 'modes'> | null => {
  if (value.valueType !== 'modes') return value.valueType;
  const types = (Object.values(value.values) as unknown[])
    .filter(
      (candidate): candidate is TokenModesValue =>
        isRecord(candidate) &&
        typeof candidate.collection === 'string' &&
        isRecord(candidate.values),
    )
    .map(finalModeType);
  const first = types[0];
  return first && types.every((type) => type === first) ? first : null;
};

const inheritedLeaf = (
  token: TokenLeaf,
  path: string,
  issues: TokenContractValidationIssue[],
): TokenLeaf | undefined => {
  const type = token.type === 'modes' ? finalModeType(token.value) : token.type;
  if (!type) {
    issues.push(
      issue(path, `Cannot inherit modes token with mixed or unresolved terminal types at ${path}`),
    );
    return undefined;
  }
  return { type, value: `{${path}}` } as TokenLeaf;
};

const aliasInherited = (
  value: unknown,
  path: string,
  excluded: readonly string[],
  issues: TokenContractValidationIssue[],
  relative = '',
): unknown => {
  if (excluded.some((entry) => relative === entry || relative.startsWith(`${entry}.`)))
    return undefined;
  if (isTokenLeaf(value)) return inheritedLeaf(value, path, issues);
  if (Array.isArray(value)) return cloneJsonValue(value);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) => {
      const childRelative = relative ? `${relative}.${key}` : key;
      const inherited = aliasInherited(child, `${path}.${key}`, excluded, issues, childRelative);
      return inherited === undefined ? [] : [[key, inherited]];
    }),
  );
};

const mergeInherited = (inherited: unknown, local: unknown): unknown => {
  if (!isRecord(inherited) || !isRecord(local) || isTokenLeaf(inherited) || isTokenLeaf(local))
    return local;
  const merged: Record<string, unknown> = { ...inherited };
  for (const [key, value] of Object.entries(local))
    merged[key] = key in merged ? mergeInherited(merged[key], value) : value;
  return merged;
};

const isComponentPath = (path: string): boolean =>
  path.startsWith('components.items.') || path.startsWith('components.shared.');

const applyExtends = (
  raw: Record<string, unknown>,
  local: Record<string, unknown>,
  path: string,
  ancestors: ReadonlySet<string>,
  expandAt: (targetPath: string, ancestors: ReadonlySet<string>) => unknown,
  issues: TokenContractValidationIssue[],
): unknown => {
  if (!Object.hasOwn(raw, 'extends')) return local;
  const spec = raw.extends;
  const targetPath = isRecord(spec) ? extractReferencePath(spec.path) : null;
  if (!targetPath || !isComponentPath(targetPath)) {
    issues.push(issue(`${path}.extends.path`, 'Extends must reference a component object'));
    return local;
  }
  const target = expandAt(targetPath, ancestors);
  if (!isRecord(target) || isTokenLeaf(target)) {
    issues.push(issue(`${path}.extends.path`, `Extends target ${targetPath} is missing or cyclic`));
    return local;
  }
  const excluded =
    isRecord(spec) && Array.isArray(spec.exclude)
      ? spec.exclude.filter((value): value is string => typeof value === 'string')
      : [];
  return mergeInherited(aliasInherited(target, targetPath, excluded, issues), local);
};

/** Expands component `extends` without mutating the source; inherited leaves retain source aliases. */
export const expandTokenContractExtends = (source: TokenContractV1): ExpandedTokenContract => {
  const contract = cloneJsonValue(source);
  const issues: TokenContractValidationIssue[] = [];
  const cache = new Map<string, unknown>();
  const expandAt = (path: string, ancestors: ReadonlySet<string>): unknown => {
    if (cache.has(path)) return cache.get(path);
    if (ancestors.has(path)) {
      issues.push(issue(`${path}.extends.path`, `Circular component extends at ${path}`));
      return undefined;
    }
    const raw = getValueByPath(source, path);
    if (raw === undefined) return undefined;
    if (isTokenLeaf(raw) || Array.isArray(raw) || !isRecord(raw)) return cloneJsonValue(raw);
    // Layer composition is a link to a child recipe, not object/token inheritance.
    if (/^components\.(items|shared)\.[^.]+\.layers\.[^.]+$/.test(path)) return cloneJsonValue(raw);
    const nextAncestors = new Set(ancestors).add(path);
    const local = Object.fromEntries(
      Object.entries(raw)
        .filter(([key]) => key !== 'extends')
        .map(([key]) => [key, expandAt(`${path}.${key}`, nextAncestors)]),
    );
    const result = applyExtends(raw, local, path, nextAncestors, expandAt, issues);
    cache.set(path, result);
    return result;
  };
  for (const section of ['items', 'shared'] as const) {
    for (const name of Object.keys(source.components[section] ?? {})) {
      const expanded = expandAt(`components.${section}.${name}`, new Set());
      if (expanded) {
        const components = contract.components[section] as Record<string, unknown>;
        components[name] = expanded;
      }
    }
  }
  return { contract, issues };
};
