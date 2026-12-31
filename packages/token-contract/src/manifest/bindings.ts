import type {
  TokenCompileCollectionPlan,
  TokenCompileComponentStyleBindingPlan,
  TokenCompileComponentTypographyBindingPlan,
  TokenCompileEffectStylePlan,
  TokenCompileLayoutGridStylePlan,
  TokenCompilePaintStylePlan,
  TokenCompileTextStylePlan,
  TokenCompileVariablePlan,
  TokenFigmaApplyOperationResult,
  TokenFigmaBindingManifest,
  TokenFigmaBindingManifestCommitRequest,
  TokenFigmaBindingStyle,
} from '../contracts';

type PlansByOperationId = {
  collections: Map<string, TokenCompileCollectionPlan>;
  componentStyles: Map<string, TokenCompileComponentStyleBindingPlan>;
  componentTypography: Map<string, TokenCompileComponentTypographyBindingPlan>;
  effectStyles: Map<string, TokenCompileEffectStylePlan>;
  layoutGridStyles: Map<string, TokenCompileLayoutGridStylePlan>;
  paintStyles: Map<string, TokenCompilePaintStylePlan>;
  textStyles: Map<string, TokenCompileTextStylePlan>;
  textStylesByPath: Map<string, TokenCompileTextStylePlan>;
  variables: Map<string, TokenCompileVariablePlan>;
};

const indexFirstBy = <Plan>(
  plans: readonly Plan[] | undefined,
  key: (plan: Plan) => string,
): Map<string, Plan> => {
  const index = new Map<string, Plan>();
  for (const plan of plans ?? []) {
    const planKey = key(plan);
    if (!index.has(planKey)) {
      index.set(planKey, plan);
    }
  }
  return index;
};

const createPlansByOperationId = (
  payload: TokenFigmaBindingManifestCommitRequest,
): PlansByOperationId => ({
  collections: indexFirstBy(payload.collectionsPlan, (plan) => plan.operationId),
  componentStyles: indexFirstBy(payload.componentStyleBindingsPlan, (plan) => plan.operationId),
  componentTypography: indexFirstBy(
    payload.componentTypographyBindingsPlan,
    (plan) => plan.operationId,
  ),
  effectStyles: indexFirstBy(payload.effectStylesPlan, (plan) => plan.operationId),
  layoutGridStyles: indexFirstBy(payload.layoutGridStylesPlan, (plan) => plan.operationId),
  paintStyles: indexFirstBy(payload.paintStylesPlan, (plan) => plan.operationId),
  textStyles: indexFirstBy(payload.textStylesPlan, (plan) => plan.operationId),
  textStylesByPath: indexFirstBy(payload.textStylesPlan, (plan) => plan.stylePath),
  variables: indexFirstBy(payload.variablesPlan, (plan) => plan.operationId),
});

const findStylePlan = (
  plans: PlansByOperationId,
  operationId: string,
  styleKind: TokenFigmaBindingStyle['styleKind'],
):
  | TokenCompileEffectStylePlan
  | TokenCompileLayoutGridStylePlan
  | TokenCompilePaintStylePlan
  | undefined => {
  if (styleKind === 'effect') {
    return plans.effectStyles.get(operationId);
  }
  if (styleKind === 'layout-grid') {
    return plans.layoutGridStyles.get(operationId);
  }
  return plans.paintStyles.get(operationId);
};

const findStyleMap = (
  manifest: TokenFigmaBindingManifest,
  styleKind: TokenFigmaBindingStyle['styleKind'],
): Record<string, TokenFigmaBindingStyle> => {
  if (styleKind === 'effect') {
    manifest.effectStyles ??= {};
    return manifest.effectStyles;
  }
  if (styleKind === 'layout-grid') {
    manifest.layoutGridStyles ??= {};
    return manifest.layoutGridStyles;
  }
  manifest.paintStyles ??= {};
  return manifest.paintStyles;
};

const commitCollectionBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  const collectionPlan = plans.collections.get(result.operationId);
  if (!(collectionPlan && result.collectionId)) return;
  const previous = manifest.collections[collectionPlan.collectionKey];
  const modeIdsByName = result.modeIdsByName ?? {};
  const retainedManagedModes =
    previous?.figmaCollectionId === result.collectionId
      ? (previous.managedModes ?? []).filter((mode) => Object.hasOwn(modeIdsByName, mode))
      : [];
  manifest.collections[collectionPlan.collectionKey] = {
    collectionName: collectionPlan.collectionName,
    contractPath: collectionPlan.contractPath,
    defaultMode: collectionPlan.defaultMode,
    figmaCollectionId: result.collectionId,
    managedModes: [...new Set([...collectionPlan.modes, ...retainedManagedModes])],
    modeIdsByName,
  };
};

const commitVariableBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  const variablePlan = plans.variables.get(result.operationId);
  if (!(variablePlan && result.variableId)) return;
  manifest.variables[variablePlan.tokenPath] = {
    aliasPreserved: variablePlan.aliasPreserved,
    alphaProxy:
      result.alphaProxy ?? (variablePlan.alphaProxyRecovery ? undefined : variablePlan.alphaProxy),
    compatibilityBindings: result.compatibilityBindings,
    pendingMigrationBindings: result.pendingMigrationBindings,
    codeSyntaxByPlatform: variablePlan.codeSyntaxByPlatform,
    dependencyPaths: variablePlan.dependencyPaths,
    figmaCollectionId: result.collectionId ?? variablePlan.existingCollectionId ?? '',
    figmaVariableId: result.variableId,
    figmaOnly: variablePlan.figmaOnly,
    inspectorHidden: variablePlan.inspectorHidden,
    materialized: variablePlan.materialized,
    modeDependencies: variablePlan.modeDependencies,
    modeDomain: variablePlan.modeDependencies[0] ?? '',
    resolvedType: variablePlan.resolvedType,
    scopes: variablePlan.scopes,
    status: result.status === 'orphaned' ? 'orphaned' : 'active',
    tokenPath: variablePlan.tokenPath,
    tokenType: variablePlan.tokenType,
    variableName: variablePlan.variableName,
  };
};

const commitTextStyleBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  const textStylePlan = plans.textStyles.get(result.operationId);
  if (!(textStylePlan && result.textStyleId)) return;
  manifest.textStyles[textStylePlan.stylePath] = {
    dependencyPaths: textStylePlan.dependencyPaths,
    figmaTextStyleId: result.textStyleId,
    status: 'active',
    styleName: textStylePlan.styleName,
    stylePath: textStylePlan.stylePath,
    tokenPath: textStylePlan.tokenPath,
  };
};

const commitFigmaStyleBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  if (!(result.styleId && result.styleKind)) return;
  const stylePlan = findStylePlan(plans, result.operationId, result.styleKind);
  if (!stylePlan) return;
  findStyleMap(manifest, result.styleKind)[stylePlan.stylePath] = {
    dependencyPaths: [...stylePlan.dependencyPaths],
    figmaStyleId: result.styleId,
    status: result.status === 'orphaned' ? 'orphaned' : 'active',
    styleKind: result.styleKind,
    styleName: stylePlan.styleName,
    stylePath: stylePlan.stylePath,
    tokenPath: stylePlan.tokenPath,
  };
};

const commitComponentStyleBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  const componentStylePlan = plans.componentStyles.get(result.operationId);
  if (!(componentStylePlan && result.styleId)) return;
  manifest.componentStyleBindings ??= {};
  manifest.componentStyleBindings[componentStylePlan.operationId] = {
    appliedNodeIds: [...(result.appliedNodeIds ?? [])].sort(),
    componentName: componentStylePlan.componentName,
    figmaStyleId: result.styleId,
    layerName: componentStylePlan.layerName,
    operationId: componentStylePlan.operationId,
    status: result.status === 'orphaned' ? 'orphaned' : 'active',
    styleKind: componentStylePlan.styleKind,
    styleName: componentStylePlan.styleName,
    stylePath: componentStylePlan.stylePath,
    tokenPath: componentStylePlan.tokenPath,
  };
};

const commitComponentTypographyBinding = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  const componentTypographyPlan = plans.componentTypography.get(result.operationId);
  if (!(componentTypographyPlan && result.textStyleId)) return;
  const textStylePlan = plans.textStylesByPath.get(componentTypographyPlan.stylePath);
  manifest.componentTypographyBindings ??= {};
  manifest.componentTypographyBindings[componentTypographyPlan.operationId] = {
    appliedNodeIds: [...(result.appliedNodeIds ?? [])].sort(),
    componentName: componentTypographyPlan.componentName,
    dependencyPaths: [...(textStylePlan?.dependencyPaths ?? [])],
    figmaTextStyleId: result.textStyleId,
    layerName: componentTypographyPlan.layerName,
    operationId: componentTypographyPlan.operationId,
    status: result.status === 'orphaned' ? 'orphaned' : 'active',
    styleName: componentTypographyPlan.styleName,
    stylePath: componentTypographyPlan.stylePath,
    tokenPath: componentTypographyPlan.tokenPath,
  };
};

const commitOperationResult = (
  manifest: TokenFigmaBindingManifest,
  plans: PlansByOperationId,
  result: TokenFigmaApplyOperationResult,
): void => {
  commitCollectionBinding(manifest, plans, result);
  commitVariableBinding(manifest, plans, result);
  commitTextStyleBinding(manifest, plans, result);
  commitFigmaStyleBinding(manifest, plans, result);
  commitComponentStyleBinding(manifest, plans, result);
  commitComponentTypographyBinding(manifest, plans, result);
};

export const commitOperationResults = (
  manifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): void => {
  const plans = createPlansByOperationId(payload);
  const operationResults = [...payload.operationResults].sort((left, right) =>
    left.operationId.localeCompare(right.operationId),
  );
  for (const result of operationResults) {
    commitOperationResult(manifest, plans, result);
  }
};
