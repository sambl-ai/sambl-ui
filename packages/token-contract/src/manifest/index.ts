import type {
  TokenContractValidationIssue,
  TokenFigmaBindingManifest,
  TokenFigmaBindingManifestCommitRequest,
  TokenFigmaBindingManifestCommitResponse,
} from '../contracts';
import { commitOperationResults } from './bindings';
import { commitRetiredVariableResults } from './retired-variables';

const isActiveAlphaProxyPlan = (
  tokenPath: string,
  plan: NonNullable<TokenFigmaBindingManifestCommitRequest['variablesPlan']>[number],
): boolean =>
  plan.figmaOnly && plan.materialized && tokenPath.startsWith('figma-only.palette-alpha.');

export type TokenFigmaBindingManifestCommitInput = {
  currentRevisionId: string;
  existingManifest?: TokenFigmaBindingManifest;
  payload: TokenFigmaBindingManifestCommitRequest;
  projectId: string;
};

let manifestRevisionSequence = 0;

const createManifestRevisionId = (): string => {
  manifestRevisionSequence += 1;
  return `manifest_${Date.now()}_${manifestRevisionSequence}`;
};

const createIssue = (
  code: TokenContractValidationIssue['code'],
  path: string,
  message: string,
  details?: Record<string, unknown>,
): TokenContractValidationIssue => ({
  code,
  details,
  message,
  path,
  severity: 'error',
});

const collectDiagnostics = ({
  currentRevisionId,
  existingManifest,
  payload,
}: TokenFigmaBindingManifestCommitInput): TokenContractValidationIssue[] => {
  const diagnostics: TokenContractValidationIssue[] = [];
  if (payload.contractRevisionId !== currentRevisionId) {
    diagnostics.push(
      createIssue(
        'CONFLICT_REVISION',
        'contractRevisionId',
        'Binding manifest commit rejected because contractRevisionId is not current',
        { currentRevisionId },
      ),
    );
  }
  if (
    payload.baseManifestRevisionId &&
    existingManifest &&
    payload.baseManifestRevisionId !== existingManifest.manifestRevisionId
  ) {
    diagnostics.push(
      createIssue(
        'CONFLICT_BINDING_MANIFEST',
        'baseManifestRevisionId',
        'Binding manifest commit rejected because baseManifestRevisionId is stale',
        { currentManifestRevisionId: existingManifest.manifestRevisionId },
      ),
    );
  }
  return diagnostics;
};

const createEmptyManifest = (
  projectId: string,
  payload: TokenFigmaBindingManifestCommitRequest,
): TokenFigmaBindingManifest => ({
  collections: {},
  compilePlanId:
    resolveCommitScope(payload) === 'full-reconciliation' ? payload.compilePlanId : undefined,
  componentStyleBindings: {},
  componentTypographyBindings: {},
  contractRevisionId: payload.contractRevisionId,
  effectStyles: {},
  fileKey: payload.fileKey,
  hasUnappliedOperations: resolveCommitScope(payload) === 'scoped-patch',
  layoutGridStyles: {},
  manifestRevisionId: createManifestRevisionId(),
  paintStyles: {},
  projectId,
  retiredVariables: {},
  textStyles: {},
  updatedAt: new Date().toISOString(),
  variables: {},
});

const resolveCommitScope = (
  payload: TokenFigmaBindingManifestCommitRequest,
): 'full-reconciliation' | 'scoped-patch' => {
  if (payload.commitScope) {
    return payload.commitScope;
  }
  return payload.appliedAllOperations === false ? 'scoped-patch' : 'full-reconciliation';
};

const createReconciledManifest = (
  existingManifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): TokenFigmaBindingManifest => ({
  // A missing collection plan does not prove that its remaining native variables were migrated.
  collections: { ...existingManifest.collections },
  compilePlanId: payload.compilePlanId,
  componentStyleBindings: Object.fromEntries(
    (payload.componentStyleBindingsPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.componentStyleBindings?.[plan.operationId];
      return binding ? [[plan.operationId, binding]] : [];
    }),
  ),
  componentTypographyBindings: Object.fromEntries(
    (payload.componentTypographyBindingsPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.componentTypographyBindings?.[plan.operationId];
      return binding ? [[plan.operationId, binding]] : [];
    }),
  ),
  contractRevisionId: payload.contractRevisionId,
  effectStyles: Object.fromEntries(
    (payload.effectStylesPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.effectStyles?.[plan.stylePath];
      return binding ? [[plan.stylePath, binding]] : [];
    }),
  ),
  fileKey: payload.fileKey,
  hasUnappliedOperations: false,
  layoutGridStyles: Object.fromEntries(
    (payload.layoutGridStylesPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.layoutGridStyles?.[plan.stylePath];
      return binding ? [[plan.stylePath, binding]] : [];
    }),
  ),
  manifestRevisionId: createManifestRevisionId(),
  paintStyles: Object.fromEntries(
    (payload.paintStylesPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.paintStyles?.[plan.stylePath];
      return binding ? [[plan.stylePath, binding]] : [];
    }),
  ),
  projectId: existingManifest.projectId,
  retiredVariables: { ...existingManifest.retiredVariables },
  textStyles: Object.fromEntries(
    (payload.textStylesPlan ?? []).flatMap((plan) => {
      const binding = existingManifest.textStyles[plan.stylePath];
      return binding ? [[plan.stylePath, binding]] : [];
    }),
  ),
  updatedAt: new Date().toISOString(),
  // Absence from a new projection is a deletion request, not proof of native removal.
  variables: { ...existingManifest.variables },
});

const createUpdatedManifest = (
  existingManifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): TokenFigmaBindingManifest => ({
  ...existingManifest,
  collections: { ...existingManifest.collections },
  componentStyleBindings: { ...existingManifest.componentStyleBindings },
  componentTypographyBindings: { ...existingManifest.componentTypographyBindings },
  compilePlanId: payload.compilePlanId,
  contractRevisionId: payload.contractRevisionId,
  effectStyles: { ...existingManifest.effectStyles },
  hasUnappliedOperations:
    existingManifest.hasUnappliedOperations === true || payload.appliedAllOperations === false,
  layoutGridStyles: { ...existingManifest.layoutGridStyles },
  manifestRevisionId: createManifestRevisionId(),
  paintStyles: { ...existingManifest.paintStyles },
  textStyles: { ...existingManifest.textStyles },
  updatedAt: new Date().toISOString(),
  variables: { ...existingManifest.variables },
});

const dropPromotedRetiredVariables = (
  manifest: TokenFigmaBindingManifest,
  payload: TokenFigmaBindingManifestCommitRequest,
): void => {
  const plansByOperationId = new Map<string, NonNullable<typeof payload.variablesPlan>[number]>();
  for (const plan of payload.variablesPlan ?? []) {
    if (!plansByOperationId.has(plan.operationId)) plansByOperationId.set(plan.operationId, plan);
  }
  const retiredVariables = { ...manifest.retiredVariables };
  for (const result of payload.operationResults) {
    if (!(result.status === 'created' || result.status === 'updated')) continue;
    const plan = plansByOperationId.get(result.operationId);
    if (!(plan && isActiveAlphaProxyPlan(plan.tokenPath, plan))) continue;
    delete retiredVariables[plan.tokenPath];
  }
  manifest.retiredVariables = retiredVariables;
};

export const commitTokenFigmaBindingManifest = (
  input: TokenFigmaBindingManifestCommitInput,
): TokenFigmaBindingManifestCommitResponse => {
  const diagnostics = collectDiagnostics(input);
  const scope = resolveCommitScope(input.payload);
  const manifest = input.existingManifest
    ? scope === 'full-reconciliation'
      ? createReconciledManifest(input.existingManifest, input.payload)
      : createUpdatedManifest(input.existingManifest, input.payload)
    : createEmptyManifest(input.projectId, input.payload);

  if (diagnostics.length > 0) {
    return { diagnostics, manifest, warnings: [] };
  }

  commitOperationResults(manifest, input.payload);
  dropPromotedRetiredVariables(manifest, input.payload);
  return {
    diagnostics: [],
    manifest,
    warnings: commitRetiredVariableResults(manifest, input.payload),
  };
};

export const __resetTokenContractManifestSequenceForTests = (): void => {
  manifestRevisionSequence = 0;
};
