import { UNSORTED_CATEGORY_ID } from '../component-categories';
import type {
  TokenCompileApplyOperation,
  TokenCompilePreviewResult,
  TokenCompileVariablePlan,
  TokenContractCompilePreviewOptions,
  TokenContractV1,
  TokenFigmaBindingManifest,
} from '../contracts';
import { componentStructureIssue } from '../internal/component-structure';
import { cloneJsonValue, getValueByPath, isRecord } from '../internal/json';
import { normalizeMediaWidths } from '../internal/media-widths';
import { removeLegacyFigmaVariableScopes } from '../internal/metadata';
import { migrateComponentCategories } from '../migration';
import { validateTokenContract } from '../validation';
import { selectTokenCompileApplyDelta } from './apply-delta';
import {
  collectCollectionPlans,
  collectRemovedCollectionIssues,
  collectRemovedCollectionPlans,
} from './collections';
import { collectRetiredVariables } from './retired-variables';
import { collectStylePlans } from './styles';
import { filterStylePlansByChangedPaths } from './styles-filter';
import { collectApplyVariableReferences } from './variable-references';
import { collectVariableTokenEntries } from './variable-token-index';
import { collectVariablePlans } from './variables';

export { reconcileTokenCompilePreview } from './reconcile-preview';

export type TokenContractPreviewInput = {
  contract: TokenContractV1;
  existingManifest?: TokenFigmaBindingManifest;
  options?: TokenContractCompilePreviewOptions;
};

export const normalizeTokenContract = (contract: TokenContractV1): TokenContractV1 => {
  const normalized = cloneJsonValue(contract);
  normalized.components = migrateComponentCategories(normalized.components);
  if (isRecord(normalized.components) && normalized.components.categories === undefined)
    normalized.components.categories = { [UNSORTED_CATEGORY_ID]: { name: 'Unsorted', order: 1 } };
  removeLegacyFigmaVariableScopes(normalized);
  normalizeMediaWidths(normalized);
  if (isRecord(normalized.semantic.colors)) {
    normalized.semantic.colors = Object.fromEntries(
      Object.entries(normalized.semantic.colors).sort(([left], [right]) =>
        left.localeCompare(right, 'en'),
      ),
    );
  }
  return normalized;
};

let compilePlanSequence = 0;

const createCompilePlanId = (): string => {
  compilePlanSequence += 1;
  return `compile_${Date.now()}_${compilePlanSequence}`;
};

const toCollectionSummary = (
  variablesPlan: NonNullable<TokenCompilePreviewResult['plan']['variablesPlan']>,
) => {
  const grouped = new Map<string, TokenCompileVariablePlan[]>();
  for (const plan of variablesPlan) {
    const collectionPlans = grouped.get(plan.collectionName);
    if (collectionPlans) collectionPlans.push(plan);
    else grouped.set(plan.collectionName, [plan]);
  }
  return Array.from(grouped.entries()).map(([collectionName, variables]) => ({
    collectionName,
    modes: Object.keys(variables[0]?.valuesByMode ?? { value: true }),
    variables: variables.map((plan) => ({
      name: plan.variableName,
      type: plan.resolvedType,
      valuesByMode: Object.fromEntries(
        Object.entries(plan.valuesByMode).map(([mode, value]) => [
          mode,
          typeof value === 'object' && value !== null ? JSON.stringify(value) : value,
        ]),
      ),
    })),
  }));
};

const toApplyOperations = (input: {
  collectionsPlan: NonNullable<TokenCompilePreviewResult['plan']['collectionsPlan']>;
  componentStyleBindingsPlan: NonNullable<
    TokenCompilePreviewResult['plan']['componentStyleBindingsPlan']
  >;
  componentTypographyBindingsPlan: NonNullable<
    TokenCompilePreviewResult['plan']['componentTypographyBindingsPlan']
  >;
  effectStylesPlan: NonNullable<TokenCompilePreviewResult['plan']['effectStylesPlan']>;
  layoutGridStylesPlan: NonNullable<TokenCompilePreviewResult['plan']['layoutGridStylesPlan']>;
  paintStylesPlan: NonNullable<TokenCompilePreviewResult['plan']['paintStylesPlan']>;
  textStylesPlan: NonNullable<TokenCompilePreviewResult['plan']['textStylesPlan']>;
  retiredVariables: NonNullable<TokenCompilePreviewResult['plan']['retiredVariables']>;
  variablesPlan: NonNullable<TokenCompilePreviewResult['plan']['variablesPlan']>;
}): TokenCompileApplyOperation[] => {
  return [
    ...input.collectionsPlan.map((plan) => ({
      collectionName: plan.collectionName,
      operationId: plan.operationId,
      operationType: 'upsert-collection' as const,
    })),
    ...input.variablesPlan.map((plan) => ({
      operationId: plan.operationId,
      operationType: 'upsert-variable' as const,
      tokenPath: plan.tokenPath,
      variableName: plan.variableName,
    })),
    ...Array.from(new Set(input.retiredVariables.map((variable) => variable.tokenPath))).map(
      (tokenPath) => ({
        operationId: `retired-variable:${tokenPath}`,
        operationType: 'cleanup-retired-variable' as const,
        tokenPath,
      }),
    ),
    ...input.textStylesPlan.map((plan) => ({
      operationId: plan.operationId,
      operationType: 'upsert-text-style' as const,
      styleName: plan.styleName,
      stylePath: plan.stylePath,
    })),
    ...input.paintStylesPlan.map((plan) => ({
      operationId: plan.operationId,
      operationType: 'upsert-paint-style' as const,
      styleName: plan.styleName,
      stylePath: plan.stylePath,
    })),
    ...input.effectStylesPlan.map((plan) => ({
      operationId: plan.operationId,
      operationType: 'upsert-effect-style' as const,
      styleName: plan.styleName,
      stylePath: plan.stylePath,
    })),
    ...input.layoutGridStylesPlan.map((plan) => ({
      operationId: plan.operationId,
      operationType: 'upsert-layout-grid-style' as const,
      styleName: plan.styleName,
      stylePath: plan.stylePath,
    })),
    ...input.componentTypographyBindingsPlan.map((plan) => ({
      componentName: plan.componentName,
      operationId: plan.operationId,
      operationType: 'apply-component-typography' as const,
      styleName: plan.styleName,
      tokenPath: plan.tokenPath,
    })),
    ...input.componentStyleBindingsPlan.map((plan) => ({
      componentName: plan.componentName,
      operationId: plan.operationId,
      operationType: 'apply-component-style' as const,
      styleKind: plan.styleKind,
      styleName: plan.styleName,
      tokenPath: plan.tokenPath,
    })),
  ];
};

export const compileTokenContractPreview = ({
  contract,
  existingManifest,
  options = {},
}: TokenContractPreviewInput): TokenCompilePreviewResult => {
  const structuralIssue = componentStructureIssue(contract.components);
  if (structuralIssue)
    return {
      diagnostics: [structuralIssue],
      plan: {
        compilePlanId: createCompilePlanId(),
        collections: [],
        components: [],
        modeSupportRequired: false,
      },
      warnings: [],
    };
  const normalizedContract = normalizeTokenContract(contract);
  const requestedChangedPaths = options.changedPaths?.filter(Boolean);
  const changedPaths = requestedChangedPaths?.every(
    (path) => getValueByPath(normalizedContract, path) !== undefined,
  )
    ? requestedChangedPaths
    : undefined;
  const variableChangedPaths = changedPaths?.some(
    (path) =>
      path === 'metadata' ||
      path.startsWith('metadata.') ||
      path === 'modeCollections' ||
      path.startsWith('modeCollections.'),
  )
    ? undefined
    : changedPaths;
  const bindingManifestScope =
    changedPaths && changedPaths.length > 0 ? 'scoped-patch' : 'full-reconciliation';
  const validation = validateTokenContract(normalizedContract);
  const variableTokenEntries = collectVariableTokenEntries(normalizedContract);
  const variablesPlan = collectVariablePlans({
    changedPaths: variableChangedPaths,
    contract: normalizedContract,
    existingManifest,
    tokenEntries: variableTokenEntries,
  });
  const collectionsPlan = collectCollectionPlans(
    normalizedContract,
    variablesPlan,
    existingManifest,
  );
  const removedCollections = collectRemovedCollectionPlans(normalizedContract, existingManifest);
  const stylePlans = filterStylePlansByChangedPaths(
    collectStylePlans(normalizedContract, existingManifest),
    changedPaths,
  );
  const applyDelta = selectTokenCompileApplyDelta(
    {
      collectionsPlan,
      componentStyleBindingsPlan: stylePlans.componentStyleBindingsPlan,
      componentTypographyBindingsPlan: stylePlans.componentTypographyBindingsPlan,
      effectStylesPlan: stylePlans.effectStylesPlan,
      layoutGridStylesPlan: stylePlans.layoutGridStylesPlan,
      paintStylesPlan: stylePlans.paintStylesPlan,
      textStylesPlan: stylePlans.textStylesPlan,
      variablesPlan,
    },
    existingManifest,
  );
  const retiredVariables = collectRetiredVariables(
    existingManifest,
    variablesPlan,
    !variableChangedPaths?.length,
  );
  const applyOperations = toApplyOperations({ ...applyDelta, retiredVariables });
  const compilePlanId = createCompilePlanId();
  const requiresTimingVariables = variablesPlan.some((plan) => plan.resolvedType === 'TIMING');
  const modeSupportRequired = applyDelta.collectionsPlan.some((plan) => plan.modes.length > 1);

  return {
    diagnostics: [
      ...validation.issues.filter((issue) => issue.severity === 'error'),
      ...collectRemovedCollectionIssues(normalizedContract, existingManifest),
    ],
    plan: {
      applyOperations,
      bindingManifestScope,
      capabilitiesRequired: requiresTimingVariables
        ? {
            supportsTimingVariables: true,
          }
        : undefined,
      collections: toCollectionSummary(variablesPlan),
      collectionsPlan,
      compilePlanId,
      components: Object.keys(normalizedContract.components.items).map((componentName) => ({
        componentName,
        stateGroups: Object.keys(normalizedContract.components.stateSchema?.groups ?? {}),
        themes: Object.keys(normalizedContract.components.items[componentName]?.theme ?? {}),
        variants: [],
      })),
      componentStyleBindingsPlan: stylePlans.componentStyleBindingsPlan,
      componentTypographyBindingsPlan: stylePlans.componentTypographyBindingsPlan,
      effectStylesPlan: stylePlans.effectStylesPlan,
      expectedBindingChanges: {
        collections: Object.fromEntries(
          applyDelta.collectionsPlan.map((plan) => [
            plan.collectionKey,
            plan.existingCollectionId ? 'update' : 'create',
          ]),
        ),
        orphanedVariables: [],
        variables: Object.fromEntries(
          applyDelta.variablesPlan.map((plan) => [
            plan.tokenPath,
            plan.existingVariableId ? 'update' : 'create',
          ]),
        ),
      },
      layoutGridStylesPlan: stylePlans.layoutGridStylesPlan,
      modeSupportRequired,
      paintStylesPlan: stylePlans.paintStylesPlan,
      ...(removedCollections.length > 0 && { removedCollections }),
      retiredVariables,
      target: options.target,
      textStylesPlan: stylePlans.textStylesPlan,
      variableReferences: collectApplyVariableReferences(applyDelta, existingManifest),
      variablesPlan,
    },
    warnings: modeSupportRequired
      ? [
          {
            code: 'MODE_SUPPORT_REQUIRED',
            message: 'Figma mode support is required to apply this contract',
            path: 'modeCollections',
            severity: 'warning',
          },
        ]
      : [],
  };
};
