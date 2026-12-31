import {
  createDefaultTokenContract,
  type TokenCompileEffectStylePlan,
  type TokenCompileLayoutGridStylePlan,
  type TokenCompilePaintStylePlan,
  type TokenCompilePreviewResult,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
} from '../../packages/token-contract/src';

type StylePlan =
  TokenCompileEffectStylePlan | TokenCompileLayoutGridStylePlan | TokenCompilePaintStylePlan;

export const createProfileContract = (
  tokenCount: number,
): { contract: TokenContractV1; patchPath: string } => {
  const contract = createDefaultTokenContract();
  const profileScale: Record<string, { type: 'color'; value: string }> = {};
  for (let index = 0; index < tokenCount; index += 1) {
    const red = (index * 53) % 256;
    const green = (index * 97) % 256;
    const blue = (index * 193) % 256;
    profileScale[`token-${String(index).padStart(5, '0')}`] = {
      type: 'color',
      value: `#${red.toString(16).padStart(2, '0')}${green
        .toString(16)
        .padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`,
    };
  }
  contract.core.palette.profile = profileScale;
  return {
    contract,
    patchPath:
      tokenCount > 0
        ? `core.palette.profile.token-${String(Math.floor(tokenCount / 2)).padStart(5, '0')}`
        : 'core.palette.neutral.100',
  };
};

export const createAppliedManifest = (
  preview: TokenCompilePreviewResult,
): TokenFigmaBindingManifest => {
  const plan = preview.plan;
  const collectionIds = new Map(
    (plan.collectionsPlan ?? []).map((collection, index) => [
      collection.collectionKey,
      `VariableCollectionId:profile:${index}`,
    ]),
  );
  const collections = Object.fromEntries(
    (plan.collectionsPlan ?? []).map((collection) => [
      collection.collectionKey,
      {
        collectionName: collection.collectionName,
        contractPath: collection.contractPath,
        defaultMode: collection.defaultMode,
        figmaCollectionId: collectionIds.get(collection.collectionKey) ?? '',
        modeIdsByName: Object.fromEntries(
          collection.modes.map((mode, index) => [
            mode,
            `ModeId:${collection.collectionKey}:${index}`,
          ]),
        ),
        valueHash: collection.valueHash,
      },
    ]),
  );
  const variables = Object.fromEntries(
    (plan.variablesPlan ?? []).map((variable, index) => [
      variable.tokenPath,
      {
        aliasPreserved: variable.aliasPreserved,
        codeSyntaxByPlatform: variable.codeSyntaxByPlatform,
        dependencyPaths: variable.dependencyPaths,
        figmaCollectionId: collectionIds.get(variable.collectionKey) ?? '',
        figmaOnly: variable.figmaOnly,
        figmaVariableId: `VariableID:profile:${index}`,
        inspectorHidden: variable.inspectorHidden,
        materialized: variable.materialized,
        modeDependencies: variable.modeDependencies,
        modeDomain: variable.collectionKey,
        resolvedType: variable.resolvedType,
        scopes: variable.scopes,
        status: 'active' as const,
        tokenPath: variable.tokenPath,
        tokenType: variable.tokenType,
        valueHash: variable.valueHash,
        variableName: variable.variableName,
      },
    ]),
  );
  const textStyles = Object.fromEntries(
    (plan.textStylesPlan ?? []).map((style, index) => [
      style.stylePath,
      {
        dependencyPaths: style.dependencyPaths,
        figmaTextStyleId: `TextStyleID:profile:${index}`,
        status: 'active' as const,
        styleName: style.styleName,
        stylePath: style.stylePath,
        tokenPath: style.tokenPath,
        valueHash: style.valueHash,
      },
    ]),
  );
  const toStyleBindings = (
    styles: readonly StylePlan[],
    kind: 'effect' | 'layout-grid' | 'paint',
  ) =>
    Object.fromEntries(
      styles.map((style, index) => [
        style.stylePath,
        {
          dependencyPaths: style.dependencyPaths,
          figmaStyleId: `StyleID:${kind}:${index}`,
          status: 'active' as const,
          styleKind: kind,
          styleName: style.styleName,
          stylePath: style.stylePath,
          tokenPath: style.tokenPath,
          valueHash: style.valueHash,
        },
      ]),
    );

  return {
    collections,
    componentStyleBindings: {},
    componentTypographyBindings: {},
    compilePlanHash: plan.compilePlanHash,
    contractRevisionId: 'profile-revision',
    effectStyles: toStyleBindings(plan.effectStylesPlan ?? [], 'effect'),
    fileKey: 'profile-file',
    hasUnappliedOperations: false,
    layoutGridStyles: toStyleBindings(plan.layoutGridStylesPlan ?? [], 'layout-grid'),
    manifestRevisionId: 'profile-manifest',
    paintStyles: toStyleBindings(plan.paintStylesPlan ?? [], 'paint'),
    projectId: 'profile-project',
    retiredVariables: {},
    textStyles,
    updatedAt: '2026-01-01T00:00:00.000Z',
    variables,
  };
};

export const patchContract = (contract: TokenContractV1, path: string): TokenContractV1 => {
  const patched = JSON.parse(JSON.stringify(contract)) as TokenContractV1;
  const token = path.split('.').reduce<unknown>((current, segment) => {
    if (typeof current !== 'object' || current === null || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[segment];
  }, patched);
  if (typeof token !== 'object' || token === null || Array.isArray(token)) {
    throw new Error(`Profile patch token is missing: ${path}`);
  }
  const leaf = token as { type?: unknown; value?: unknown };
  if (typeof leaf.value === 'string') {
    leaf.value = '#123456';
    return patched;
  }
  if (
    leaf.type === 'modes' &&
    typeof leaf.value === 'object' &&
    leaf.value !== null &&
    !Array.isArray(leaf.value) &&
    typeof (leaf.value as { values?: unknown }).values === 'object' &&
    (leaf.value as { values?: unknown }).values !== null
  ) {
    const modeValue = leaf.value as { values: Record<string, unknown> };
    modeValue.values.light = '#123456';
    return patched;
  }
  throw new Error(`Profile patch token is not a color leaf: ${path}`);
};
