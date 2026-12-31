import { compileFigmaComponentKit } from '../figma-kit';

export type {
  UiCodeApiManifest,
  UiCodeComponentReference,
  UiCodeComponentSection,
  UiCodeComponentSummary,
  UiCodeReferenceSnapshot,
} from './ui-code-reference';
export {
  createUiCodeReferenceSnapshot,
  getUiCodeComponent,
} from './ui-code-reference';

export { listUiCodeComponents } from './ui-code-search';

import type {
  TokenCompileApplyOperation,
  TokenCompilePlan,
  TokenCompilePreviewResult,
  TokenContractV1,
} from '../contracts';
import type {
  TokenContractAgentPreviewPayload,
  TokenContractAgentWidgetPayload,
  TokenContractFigmaApplyPlan,
  TokenContractOperationGroup,
  TokenContractOperationSelection,
} from './agent.types';

export type {
  TokenContractAgentPreviewPayload,
  TokenContractAgentWidgetPayload,
  TokenContractFigmaApplyPlan,
  TokenContractOperationGroup,
  TokenContractOperationSelection,
} from './agent.types';

export { compileTokenContractPreview, createTokenContractPreviewInput } from './preview-input';

const resolveOperationGroup = (
  operation: TokenCompileApplyOperation,
): TokenContractOperationGroup => {
  if (operation.operationType === 'upsert-collection') {
    return 'collections';
  }

  if (operation.operationType === 'upsert-variable') {
    return 'variables';
  }

  if (operation.operationType === 'mark-orphaned') {
    return 'orphaned-variables';
  }

  if (operation.operationType === 'cleanup-retired-variable') {
    return 'orphaned-variables';
  }

  if (operation.operationType === 'upsert-text-style') {
    return 'text-styles';
  }

  if (operation.operationType === 'upsert-paint-style') {
    return 'paint-styles';
  }

  if (operation.operationType === 'upsert-effect-style') {
    return 'effect-styles';
  }

  if (operation.operationType === 'upsert-layout-grid-style') {
    return 'layout-grid-styles';
  }

  if (operation.operationType === 'apply-component-typography') {
    return 'component-typography-bindings';
  }

  return 'component-style-bindings';
};

const collectSelectedOperationIds = (
  preview: TokenCompilePreviewResult,
  selection?: TokenContractOperationSelection,
): Set<string> | null => {
  const operations = preview.plan.applyOperations ?? [];
  if (!selection?.operationIds && !selection?.operationGroups) {
    return null;
  }

  const selectedIds = new Set(selection.operationIds ?? []);
  const selectedGroups = new Set(selection.operationGroups ?? []);
  for (const operation of operations) {
    if (selectedGroups.has(resolveOperationGroup(operation))) {
      selectedIds.add(operation.operationId);
    }
  }

  return selectedIds;
};

const collectRequiredOperationIds = (
  preview: TokenCompilePreviewResult,
  selectedIds: Set<string>,
): Set<string> => {
  const requiredIds = new Set(selectedIds);
  const selectedVariables = (preview.plan.variablesPlan ?? []).filter((plan) =>
    selectedIds.has(plan.operationId),
  );
  for (const variablePlan of selectedVariables) {
    requiredIds.add(`collection:${variablePlan.collectionKey}`);
  }

  return requiredIds;
};

const styleOperationIdForBinding = (
  preview: TokenCompilePreviewResult,
  binding: NonNullable<TokenCompilePlan['componentStyleBindingsPlan']>[number],
): string | null => {
  if (binding.styleKind === 'effect') {
    return (
      preview.plan.effectStylesPlan?.find((plan) => plan.stylePath === binding.stylePath)
        ?.operationId ?? null
    );
  }
  if (binding.styleKind === 'layout-grid') {
    return (
      preview.plan.layoutGridStylesPlan?.find((plan) => plan.stylePath === binding.stylePath)
        ?.operationId ?? null
    );
  }
  return (
    preview.plan.paintStylesPlan?.find((plan) => plan.stylePath === binding.stylePath)
      ?.operationId ?? null
  );
};

const collectPrunedOperationIds = (
  preview: TokenCompilePreviewResult,
  selectedIds: Set<string>,
): Set<string> => {
  const prunedIds = new Set(selectedIds);
  for (const binding of preview.plan.componentStyleBindingsPlan ?? []) {
    if (!selectedIds.has(binding.operationId)) {
      continue;
    }
    const styleOperationId = styleOperationIdForBinding(preview, binding);
    if (styleOperationId && !selectedIds.has(styleOperationId)) {
      prunedIds.delete(binding.operationId);
    }
  }

  for (const binding of preview.plan.componentTypographyBindingsPlan ?? []) {
    if (!selectedIds.has(binding.operationId)) {
      continue;
    }
    const styleOperationId =
      preview.plan.textStylesPlan?.find((plan) => plan.stylePath === binding.stylePath)
        ?.operationId ?? null;
    if (styleOperationId && !selectedIds.has(styleOperationId)) {
      prunedIds.delete(binding.operationId);
    }
  }

  return prunedIds;
};

export const selectCompileOperations = (
  preview: TokenCompilePreviewResult,
  selection?: TokenContractOperationSelection,
): TokenCompileApplyOperation[] => {
  const operations = preview.plan.applyOperations ?? [];
  const selectedIds = collectSelectedOperationIds(preview, selection);
  if (!selectedIds) {
    return operations;
  }

  const prunedIds = collectPrunedOperationIds(preview, selectedIds);
  const requiredIds = collectRequiredOperationIds(preview, prunedIds);
  return operations.filter((operation) => requiredIds.has(operation.operationId));
};

export const toFigmaApplyPlan = (
  preview: TokenCompilePreviewResult,
  selection?: TokenContractOperationSelection,
  contract?: TokenContractV1,
): TokenContractFigmaApplyPlan => {
  const applyOperations = selectCompileOperations(preview, selection);
  const selectedIds = new Set(applyOperations.map((operation) => operation.operationId));
  const appliedAllOperations = (preview.plan.applyOperations ?? []).every((operation) =>
    selectedIds.has(operation.operationId),
  );

  // Inspections and partial selections must never author a new kit. The caller supplies
  // the saved contract of the preview revision only at the full Apply boundary.
  const kit =
    contract &&
    appliedAllOperations &&
    preview.plan.bindingManifestScope === 'full-reconciliation' &&
    !preview.diagnostics.length
      ? compileFigmaComponentKit(contract)
      : undefined;
  return {
    applyOperations,
    ...(kit?.families.length ? { componentKitPlan: kit } : {}),
    bindingManifestScope:
      preview.plan.bindingManifestScope === 'full-reconciliation' && !appliedAllOperations
        ? 'scoped-patch'
        : preview.plan.bindingManifestScope,
    collectionsPlan: preview.plan.collectionsPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    compilePlanId: preview.plan.compilePlanId,
    componentStyleBindingsPlan: preview.plan.componentStyleBindingsPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    componentTypographyBindingsPlan: preview.plan.componentTypographyBindingsPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    effectStylesPlan: preview.plan.effectStylesPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    layoutGridStylesPlan: preview.plan.layoutGridStylesPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    paintStylesPlan: preview.plan.paintStylesPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    removedCollections: preview.plan.removedCollections?.filter((plan) =>
      selectedIds.has(`collection:${plan.targetCollectionName}`),
    ),
    retiredVariables: preview.plan.retiredVariables?.filter((variable) =>
      selectedIds.has(`retired-variable:${variable.tokenPath}`),
    ),
    target: preview.plan.target,
    textStylesPlan: preview.plan.textStylesPlan?.filter((plan) =>
      selectedIds.has(plan.operationId),
    ),
    variableReferences: preview.plan.variableReferences?.filter((reference) =>
      reference.requiredByOperationIds.some((operationId) => selectedIds.has(operationId)),
    ),
    variablesPlan: preview.plan.variablesPlan?.filter((plan) => selectedIds.has(plan.operationId)),
  };
};

export const createAgentPreviewPayload = (
  preview: TokenCompilePreviewResult,
): TokenContractAgentPreviewPayload => {
  const groups = new Map<TokenContractOperationGroup, string[]>();
  for (const operation of preview.plan.applyOperations ?? []) {
    const group = resolveOperationGroup(operation);
    groups.set(group, [...(groups.get(group) ?? []), operation.operationId]);
  }

  return {
    diagnostics: preview.diagnostics,
    operationGroups: [...groups.entries()].map(([group, operationIds]) => ({
      count: operationIds.length,
      group,
      operationIds,
    })),
    summary: {
      collections: preview.plan.collectionsPlan?.length ?? 0,
      componentStyleBindings: preview.plan.componentStyleBindingsPlan?.length ?? 0,
      componentTypographyBindings: preview.plan.componentTypographyBindingsPlan?.length ?? 0,
      effectStyles: preview.plan.effectStylesPlan?.length ?? 0,
      layoutGridStyles: preview.plan.layoutGridStylesPlan?.length ?? 0,
      paintStyles: preview.plan.paintStylesPlan?.length ?? 0,
      textStyles: preview.plan.textStylesPlan?.length ?? 0,
      variables: preview.plan.variablesPlan?.length ?? 0,
    },
    warnings: preview.warnings,
  };
};

export const createAgentWidgetPayload = (
  preview: TokenCompilePreviewResult,
): TokenContractAgentWidgetPayload => {
  return {
    kind: 'token-contract-preview-widget',
    payload: createAgentPreviewPayload(preview),
    version: 1,
  };
};
