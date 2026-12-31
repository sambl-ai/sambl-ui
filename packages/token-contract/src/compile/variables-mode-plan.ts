import type {
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaBindingManifest,
  TokenLeaf,
  TokenVariableValue,
} from '../contracts';
import { isRecord } from '../internal/json';
import { collectReferencePaths, toModeList } from '../internal/tokens';
import { declaredComponentVariableName } from './component-variable-name';
import { codeSyntaxPlatforms, toCodeSyntax, tokenVariableName, toVariableName } from './helpers';
import { isColorCompositeValue, toModeVariableValue } from './variable-values';
import { resolveFigmaVariableScopes, toResolvedType } from './variables-scopes';

type TokenModesValue = Extract<TokenLeaf, { type: 'modes' }>['value'];
const isNestedModes = (value: unknown): value is TokenModesValue =>
  isRecord(value) && typeof value.collection === 'string' && isRecord(value.values);

export const createVariablePlan = (input: {
  collectionKey: string;
  contract: TokenContractV1;
  dependencyPaths?: string[];
  existingManifest?: TokenFigmaBindingManifest;
  figmaOnly?: boolean;
  inspectorHidden?: boolean;
  materialized?: boolean;
  token: TokenLeaf;
  tokenPath: string;
  valuesByMode: Record<string, TokenVariableValue>;
  variableName?: string;
}): TokenCompileVariablePlan => {
  const dependencyPaths = [
    ...new Set(input.dependencyPaths ?? collectReferencePaths(input.token.value)),
  ];
  const variableName =
    input.variableName ??
    tokenVariableName(input.tokenPath, input.collectionKey, input.token, input.contract);
  const figmaOnly = input.figmaOnly ?? false;
  const materialized = input.materialized ?? false;
  const scopes = resolveFigmaVariableScopes(
    input.contract,
    input.tokenPath,
    input.token,
    figmaOnly,
  );
  const aliasPreserved =
    dependencyPaths.length > 0 &&
    !materialized &&
    !(input.token.type === 'color' && isColorCompositeValue(input.token.value));
  const codeSyntaxByPlatform = Object.fromEntries(
    codeSyntaxPlatforms
      .filter((platform) => platform !== 'iOS')
      .map((platform) => [platform, toCodeSyntax(input.tokenPath, platform)]),
  );
  const inspectorHidden =
    input.inspectorHidden ?? (input.tokenPath.startsWith('components.') && scopes.length === 0);
  const modeDependencies =
    input.collectionKey === 'core' || input.collectionKey === 'semantic'
      ? []
      : [input.collectionKey];
  const resolvedType = toResolvedType(input.token);
  const tokenType = input.token.type === 'modes' ? input.token.value.valueType : input.token.type;
  const existingBinding = input.existingManifest?.variables[input.tokenPath];
  const existingCollectionId =
    input.existingManifest?.collections[input.collectionKey]?.figmaCollectionId;
  const sourceCollectionKey = Object.entries(input.existingManifest?.collections ?? {}).find(
    ([, binding]) => binding.figmaCollectionId === existingBinding?.figmaCollectionId,
  )?.[0];
  const collectionMigration =
    existingBinding?.figmaVariableId &&
    existingBinding.figmaCollectionId &&
    ((existingCollectionId && existingBinding.figmaCollectionId !== existingCollectionId) ||
      (!existingCollectionId && sourceCollectionKey !== input.collectionKey))
      ? {
          sourceCollectionId: existingBinding.figmaCollectionId,
          sourceVariableId: existingBinding.figmaVariableId,
        }
      : undefined;
  return {
    aliasPreserved,
    collectionMigration,
    codeSyntaxByPlatform,
    collectionKey: input.collectionKey,
    collectionName: input.collectionKey,
    dependencyPaths,
    compatibilityBindings: existingBinding?.compatibilityBindings,
    pendingMigrationBindings: existingBinding?.pendingMigrationBindings,
    existingCollectionId,
    existingVariableId: existingBinding?.figmaVariableId,
    figmaOnly,
    inspectorHidden,
    materialized,
    modeDependencies,
    operationId: `variable:${input.tokenPath}`,
    resolvedType,
    scopes,
    tokenPath: input.tokenPath,
    tokenType,
    valuesByMode: input.valuesByMode,
    variableName,
  };
};

export const simpleModePlan = (
  contract: TokenContractV1,
  tokenPath: string,
  token: TokenLeaf & { type: 'modes' },
  existingManifest?: TokenFigmaBindingManifest,
  dependencyPaths?: string[],
): TokenCompileVariablePlan => {
  return createVariablePlan({
    collectionKey: token.value.collection,
    contract,
    dependencyPaths,
    existingManifest,
    token,
    tokenPath,
    valuesByMode: Object.fromEntries(
      toModeList(contract, token.value.collection).map((mode) => {
        const rawValue = token.value.values[mode];
        return [mode, toModeVariableValue(contract, rawValue, token.value.valueType)];
      }),
    ),
  });
};

export const recursiveModePlans = (
  contract: TokenContractV1,
  tokenPath: string,
  token: TokenLeaf & { type: 'modes' },
  existingManifest?: TokenFigmaBindingManifest,
): TokenCompileVariablePlan[] => {
  const outerCollection = token.value.collection;
  const firstNested = Object.values(token.value.values).find(isNestedModes);
  const innerCollection = firstNested?.collection ?? 'theme';
  const innerValueType = firstNested?.valueType ?? 'string';
  const outerModes = toModeList(contract, outerCollection);
  const innerModes = toModeList(contract, innerCollection);
  const branchVariableName = (innerMode: string): string => {
    if (tokenPath.startsWith('core.palette.')) {
      return `palette/${innerMode}/${tokenPath.split('.').slice(2).join('/')}`;
    }
    if (tokenPath.startsWith('semantic.colors.')) {
      return `colors/${innerMode}/${tokenPath.split('.').slice(2).join('/')}`;
    }
    const variableName =
      declaredComponentVariableName(contract, tokenPath) ?? toVariableName(tokenPath);
    if (variableName.endsWith('/family')) {
      return `${variableName.slice(0, -'/family'.length)}/${innerMode}/family`;
    }
    return `${variableName}/${innerMode}`;
  };
  const branchPlans = innerModes.map((innerMode) => {
    const branchPath = tokenPath.startsWith('core.palette.')
      ? `core.palette.${innerMode}.${tokenPath.split('.').slice(2).join('.')}`
      : `${tokenPath}.${outerCollection}.${innerCollection}.${innerMode}`;
    const rawValuesByMode = Object.fromEntries(
      outerModes.map((outerMode) => {
        const nested = token.value.values[outerMode];
        const rawValue = isNestedModes(nested) ? nested.values[innerMode] : undefined;
        return [outerMode, rawValue];
      }),
    );
    const valuesByMode = Object.fromEntries(
      Object.entries(rawValuesByMode).map(([outerMode, rawValue]) => [
        outerMode,
        toModeVariableValue(contract, rawValue, innerValueType),
      ]),
    );
    const branchToken: TokenLeaf = {
      type: 'modes',
      value: {
        collection: outerCollection,
        valueType: innerValueType,
        values: {},
      },
    };
    return createVariablePlan({
      collectionKey: outerCollection,
      contract,
      dependencyPaths: [...new Set(collectReferencePaths(rawValuesByMode))],
      existingManifest,
      token: branchToken,
      tokenPath: branchPath,
      valuesByMode,
      variableName: branchVariableName(innerMode),
    });
  });
  const selectorValuesByMode: Record<string, TokenVariableValue> = Object.fromEntries(
    innerModes.map((innerMode) => [
      innerMode,
      {
        collectionName: outerCollection,
        ref: branchVariableName(innerMode),
        type: 'alias' as const,
      },
    ]),
  );
  const selectorToken: TokenLeaf = {
    type: 'modes',
    value: {
      collection: innerCollection,
      valueType: innerValueType,
      values: {},
    },
  };
  const selectorPlan = createVariablePlan({
    collectionKey: innerCollection,
    contract,
    existingManifest,
    token: selectorToken,
    tokenPath,
    valuesByMode: selectorValuesByMode,
    variableName: declaredComponentVariableName(contract, tokenPath) ?? toVariableName(tokenPath),
  });
  return [...branchPlans, selectorPlan];
};
