import type { TokenCompilePreviewResult } from '../contracts';

/** Filters only operations proven unchanged by exact native inspection. */
export const reconcileTokenCompilePreview = (
  preview: TokenCompilePreviewResult,
  unchangedOperationIds: readonly string[],
): TokenCompilePreviewResult => {
  const unchangedIds = new Set(unchangedOperationIds);
  const operations = preview.plan.applyOperations ?? [];
  const requiredVariableIds = new Set(
    (preview.plan.variablesPlan ?? [])
      .filter(
        (plan) =>
          plan.collectionMigration ||
          (plan.compatibilityBindings?.length ?? 0) > 0 ||
          (plan.pendingMigrationBindings?.length ?? 0) > 0,
      )
      .map((plan) => plan.operationId),
  );
  const selectedIds = new Set(
    operations
      .filter((operation) => {
        if (operation.operationType === 'cleanup-retired-variable') return true;
        if (requiredVariableIds.has(operation.operationId)) return true;
        return !unchangedIds.has(operation.operationId);
      })
      .map((operation) => operation.operationId),
  );

  for (const plan of preview.plan.variablesPlan ?? []) {
    if (selectedIds.has(plan.operationId)) selectedIds.add(`collection:${plan.collectionKey}`);
  }
  for (const plan of preview.plan.componentTypographyBindingsPlan ?? []) {
    if (selectedIds.has(plan.operationId)) selectedIds.add(`text-style:${plan.stylePath}`);
  }
  for (const plan of preview.plan.componentStyleBindingsPlan ?? []) {
    if (selectedIds.has(plan.operationId))
      selectedIds.add(`${plan.styleKind}-style:${plan.stylePath}`);
  }

  const applyOperations = operations.filter((operation) => selectedIds.has(operation.operationId));
  const variableReferences = (preview.plan.variableReferences ?? [])
    .map((reference) => ({
      ...reference,
      requiredByOperationIds: reference.requiredByOperationIds.filter((id) => selectedIds.has(id)),
    }))
    .filter((reference) => reference.requiredByOperationIds.length > 0);

  return { ...preview, plan: { ...preview.plan, applyOperations, variableReferences } };
};
