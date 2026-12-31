import type {
  TokenContractV1,
  TokenFigmaCodeSyntaxPlatform,
  TokenLeaf,
  TokenVariableValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import {
  collectReferencePaths,
  extractReferencePath,
  getTokenAtPath,
  toModeList,
} from '../internal/tokens';
import { declaredComponentVariableName } from './component-variable-name';

const isColorCompositeValue = (value: unknown): value is { color: string } => {
  return isRecord(value) && typeof value.color === 'string' && 'alpha' in value;
};

export const codeSyntaxPlatforms: TokenFigmaCodeSyntaxPlatform[] = ['WEB', 'ANDROID', 'iOS'];

export const isSupportedVariableToken = (token: TokenLeaf): boolean => {
  return ['boolean', 'color', 'modes', 'number', 'string', 'timing'].includes(token.type);
};

export const toPublicSegments = (tokenPath: string): string[] => {
  const parts = tokenPath.split('.');
  if (parts[0] === 'core') {
    return parts.slice(1);
  }
  if (parts[0] === 'semantic' && parts[1] === 'typography') {
    return ['semantic-typography', ...parts.slice(2)];
  }
  if (parts[0] === 'semantic') {
    return parts.slice(1);
  }
  if (parts[0] === 'components' && parts[1] === 'shared') {
    return ['shared-components', ...parts.slice(2)];
  }
  if (parts[0] === 'components' && parts[1] === 'items') {
    return ['components', ...parts.slice(2)];
  }
  return parts;
};

export const toVariableName = (tokenPath: string, collectionKey?: string): string => {
  if (tokenPath.startsWith('semantic.collection-name.')) {
    return 'name';
  }
  const publicSegments = toPublicSegments(tokenPath);
  const path =
    tokenPath.startsWith('semantic.typography.') &&
    collectionKey !== undefined &&
    collectionKey !== 'core' &&
    collectionKey !== 'semantic' &&
    publicSegments[1] !== 'semantic'
      ? [publicSegments[0], 'semantic', ...publicSegments.slice(1)].join('/')
      : publicSegments.join('/');
  if (!collectionKey || collectionKey === 'core' || collectionKey === 'semantic') {
    return path;
  }

  if (path.endsWith(`/${collectionKey}`)) {
    return path;
  }

  if (tokenPath.startsWith('components.')) {
    return `${path}/${collectionKey}`;
  }

  return path;
};

export const toCodeSyntax = (tokenPath: string, platform: TokenFigmaCodeSyntaxPlatform): string => {
  const dotSyntax = tokenPath.startsWith('components.items.')
    ? tokenPath
        .replace(/^components\.items\./, '')
        .replace('.states.interaction=', '.variants.')
        .replace('.states.', '.variants.')
        .replaceAll('background-color', 'backgroundColor')
    : tokenPath;
  return platform === 'ANDROID' ? dotSyntax.replaceAll('.', '_').replaceAll('-', '_') : dotSyntax;
};

export const resolveCollectionForPath = (tokenPath: string): string => {
  if (tokenPath.startsWith('core.palette.')) {
    return 'theme';
  }
  if (tokenPath.startsWith('core.')) {
    return 'core';
  }
  if (tokenPath.startsWith('semantic.typography.')) {
    return 'core';
  }
  return 'theme';
};

const resolveAvailableCollection = (
  contract: TokenContractV1,
  preferredCollection: string,
  fallbackCollection = 'core',
): string => {
  if (
    preferredCollection === 'core' ||
    preferredCollection === 'semantic' ||
    contract.modeCollections[preferredCollection]
  ) {
    return preferredCollection;
  }
  return fallbackCollection;
};

export const resolveCollectionForToken = (
  contract: TokenContractV1,
  tokenPath: string,
  token?: TokenLeaf | null,
  seenPaths = new Set<string>(),
): string => {
  if (seenPaths.has(tokenPath)) {
    return resolveAvailableCollection(contract, resolveCollectionForPath(tokenPath));
  }
  seenPaths.add(tokenPath);

  const resolvedToken = token ?? getTokenAtPath(contract, tokenPath);
  if (resolvedToken?.type === 'modes') {
    const nested =
      resolvedToken.value.valueType === 'modes'
        ? Object.values(resolvedToken.value.values).find(
            (value) =>
              isRecord(value) && 'collection' in value && typeof value.collection === 'string',
          )
        : undefined;
    const collection =
      isRecord(nested) && 'collection' in nested && typeof nested.collection === 'string'
        ? nested.collection
        : resolvedToken.value.collection;
    return resolveAvailableCollection(contract, collection, resolvedToken.value.collection);
  }
  const referencePath =
    resolvedToken?.type === 'color' && isColorCompositeValue(resolvedToken.value)
      ? extractReferencePath(resolvedToken.value.color)
      : collectReferencePaths(resolvedToken?.value)[0];
  if (referencePath) {
    return resolveCollectionForToken(
      contract,
      referencePath,
      getTokenAtPath(contract, referencePath),
      seenPaths,
    );
  }
  if (resolvedToken && declaredComponentVariableName(contract, tokenPath)) return 'core';
  if (resolvedToken && tokenPath.startsWith('core.')) {
    return 'core';
  }
  if (resolvedToken && tokenPath.startsWith('semantic.colors.')) {
    return 'core';
  }
  if (
    resolvedToken &&
    tokenPath.startsWith('components.') &&
    !tokenPath.includes('.theme.') &&
    !tokenPath.includes('.states.')
  ) {
    return 'core';
  }
  return resolveAvailableCollection(contract, resolveCollectionForPath(tokenPath));
};

export const resolveReferenceVariableName = (
  referencePath: string,
  collectionName?: string,
): string => {
  return toVariableName(referencePath, collectionName);
};

export const resolveReferencedCollection = (
  contract: TokenContractV1,
  referencePath: string,
): string => {
  const referencedToken = getTokenAtPath(contract, referencePath);
  return resolveCollectionForToken(contract, referencePath, referencedToken);
};

export const componentVariableName = (tokenPath: string, collectionKey: string): string => {
  const parts = tokenPath.split('.');
  if (parts[1] === 'shared' || !['states', 'theme'].includes(parts[3] ?? '')) {
    return toVariableName(tokenPath, collectionKey);
  }

  const componentName = parts[2] ?? 'component';
  const layerName = parts.at(-2) ?? 'layer';
  const propName = parts.at(-1) ?? 'value';
  const selector = parts[3] === 'states' ? (parts[4] ?? '') : '';
  const variant = parts[5] === 'variants' ? (parts[6] ?? 'default') : 'default';
  const stateSegments = ['default', 'default', 'default'];
  let interaction = 'default';

  for (const pair of selector.split('|')) {
    const [group, value] = pair.split('=');
    if (group === 'value') {
      stateSegments[1] = value ?? 'default';
    }
    if (group === 'interaction') {
      interaction = value ?? 'default';
    }
  }

  return [
    'components',
    componentName,
    'variants',
    variant,
    ...stateSegments,
    interaction,
    layerName,
    propName,
    collectionKey,
  ].join('/');
};

export const tokenVariableName = (
  tokenPath: string,
  collectionKey: string,
  token: TokenLeaf,
  contract?: TokenContractV1,
): string => {
  const declaredName = declaredComponentVariableName(contract, tokenPath);
  if (declaredName) return declaredName;
  if (token.type === 'modes') {
    return toVariableName(
      tokenPath,
      tokenPath.startsWith('semantic.typography.') ? collectionKey : undefined,
    );
  }

  return tokenPath.startsWith('components.')
    ? componentVariableName(tokenPath, collectionKey)
    : toVariableName(tokenPath, collectionKey);
};

export const valuesByModeFromAlias = (
  contract: TokenContractV1,
  collection: string,
  referencePath: string,
): Record<string, TokenVariableValue> => {
  return Object.fromEntries(
    toModeList(contract, collection).map((mode) => [
      mode,
      { ref: resolveReferenceVariableName(referencePath), type: 'alias' },
    ]),
  );
};
