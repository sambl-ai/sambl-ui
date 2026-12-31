import type {
  TokenContractV1,
  TokenLeaf,
  TokenModesValue,
  TokenModesValueType,
  TokenReferenceValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import {
  collectReferencePaths,
  collectTokenLeafEntries,
  extractReferencePath,
  getTokenAtPath as getInternalTokenAtPath,
  toModeList,
} from '../internal/tokens';

export type TokenReferenceGroupKey = 'components.items' | 'components.shared' | 'core' | 'semantic';

export type TokenResolveContext = Record<string, string>;

export type TokenReferenceInfo = {
  group: TokenReferenceGroupKey;
  label: string;
  modeDependencies: string[];
  path: string;
  ref: TokenReferenceValue;
  tokenType: TokenLeaf['type'];
  type: TokenModesValueType;
  valuePreview: string;
};

export type TokenReferenceGroup = {
  group: TokenReferenceGroupKey;
  label: string;
  refs: TokenReferenceInfo[];
};

export type TokenReferenceListOptions = {
  includeComponents?: boolean;
  includeStyles?: boolean;
  sourcePath?: string;
  type?: TokenModesValueType;
};

const groupLabels: Record<TokenReferenceGroupKey, string> = {
  'components.items': 'Components / Items',
  'components.shared': 'Components / Shared',
  core: 'Core',
  semantic: 'Semantic',
};

const groupOrder: TokenReferenceGroupKey[] = [
  'core',
  'semantic',
  'components.shared',
  'components.items',
];

const getReferenceGroup = (path: string): TokenReferenceGroupKey | null => {
  if (path.startsWith('core.')) {
    return 'core';
  }
  if (path.startsWith('semantic.')) {
    return 'semantic';
  }
  if (path.startsWith('components.shared.')) {
    return 'components.shared';
  }
  if (path.startsWith('components.items.')) {
    return 'components.items';
  }
  return null;
};

const getLeafValueType = (token: TokenLeaf): TokenModesValueType => {
  return token.type === 'modes' ? getModesFinalType(token.value) : token.type;
};

const isNestedModes = (value: unknown): value is TokenModesValue => {
  return isRecord(value) && typeof value.collection === 'string' && isRecord(value.values);
};

const getModesFinalType = (value: TokenModesValue): TokenModesValueType => {
  if (value.valueType !== 'modes') {
    return value.valueType;
  }
  const nested = Object.values(value.values).find(isNestedModes);
  return nested ? getModesFinalType(nested) : 'modes';
};

const isAllowedReference = (
  sourcePath: string | undefined,
  group: TokenReferenceGroupKey,
): boolean => {
  if (!sourcePath) {
    return true;
  }
  if (sourcePath.startsWith('core.')) {
    return group === 'core';
  }
  if (sourcePath.startsWith('semantic.')) {
    return group === 'core' || group === 'semantic';
  }
  if (sourcePath.startsWith('components.shared.')) {
    return group === 'core' || group === 'semantic';
  }
  if (sourcePath.startsWith('components.items.')) {
    return group === 'core' || group === 'semantic' || group === 'components.shared';
  }
  return false;
};

const dependsOnPath = (
  contract: TokenContractV1,
  candidatePath: string,
  sourcePath: string,
  visited = new Set<string>(),
): boolean => {
  if (candidatePath === sourcePath) {
    return true;
  }
  if (visited.has(candidatePath)) {
    return false;
  }
  visited.add(candidatePath);

  const candidate = getInternalTokenAtPath(contract, candidatePath);
  if (!candidate) {
    return false;
  }

  return collectReferencePaths(candidate.value).some((referencePath) =>
    dependsOnPath(contract, referencePath, sourcePath, visited),
  );
};

const stringifyPreviewValue = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (isRecord(value) && typeof value.color === 'string') {
    const alpha = typeof value.alpha === 'number' ? ` / ${Math.round(value.alpha * 100)}%` : '';
    return `${value.color}${alpha}`;
  }
  if (value === null || typeof value === 'undefined') {
    return '';
  }
  return JSON.stringify(value);
};

const resolveModesValuePreview = (
  contract: TokenContractV1,
  value: TokenModesValue,
  activeContext: TokenResolveContext,
): string => {
  const mode = activeContext[value.collection] ?? toModeList(contract, value.collection)[0] ?? '';
  const rawValue = value.values[mode] ?? Object.values(value.values)[0];

  if (isNestedModes(rawValue)) {
    return resolveModesValuePreview(contract, rawValue, activeContext);
  }

  const referencePath = extractReferencePath(rawValue);
  if (referencePath) {
    return `{${referencePath}}`;
  }

  return stringifyPreviewValue(rawValue);
};

export const getTokenAtPath = (contract: TokenContractV1, path: string): TokenLeaf | null => {
  return getInternalTokenAtPath(contract, path);
};

export const resolveTokenValuePreview = (
  contract: TokenContractV1,
  path: string,
  activeContext: TokenResolveContext = {},
): string => {
  const token = getInternalTokenAtPath(contract, path);
  if (!token) {
    return '';
  }

  if (token.type === 'modes') {
    return resolveModesValuePreview(contract, token.value, activeContext);
  }

  const referencePath = extractReferencePath(token.value);
  if (referencePath) {
    return `{${referencePath}}`;
  }

  return stringifyPreviewValue(token.value);
};

export const listTokenReferences = (
  contract: TokenContractV1,
  options: TokenReferenceListOptions = {},
): TokenReferenceGroup[] => {
  const includeComponents = options.includeComponents ?? true;
  const groups = new Map<TokenReferenceGroupKey, TokenReferenceInfo[]>();

  for (const { path, token } of collectTokenLeafEntries(contract, '', {
    includeStyles: options.includeStyles ?? true,
  })) {
    const group = getReferenceGroup(path);
    if (!group) {
      continue;
    }
    if (!isAllowedReference(options.sourcePath, group)) {
      continue;
    }
    if (options.sourcePath && dependsOnPath(contract, path, options.sourcePath)) {
      continue;
    }
    if (!includeComponents && group.startsWith('components.')) {
      continue;
    }

    const type = getLeafValueType(token);
    if (options.type && type !== options.type) {
      continue;
    }

    const refs = groups.get(group) ?? [];
    refs.push({
      group,
      label: path.split('.').slice(1).join('.') || path,
      modeDependencies: token.type === 'modes' ? [token.value.collection] : [],
      path,
      ref: `{${path}}`,
      tokenType: token.type,
      type,
      valuePreview: resolveTokenValuePreview(contract, path),
    });
    groups.set(group, refs);
  }

  return groupOrder.flatMap((group) => {
    const refs = groups.get(group);
    if (!refs || refs.length === 0) {
      return [];
    }
    return [
      {
        group,
        label: groupLabels[group],
        refs: [...refs].sort((left, right) => left.path.localeCompare(right.path)),
      },
    ];
  });
};
