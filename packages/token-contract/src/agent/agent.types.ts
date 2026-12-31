import type {
  TokenCompilePlan,
  TokenCompilePreviewResult,
  TokenContractCompilePreviewOptions,
  TokenContractV1,
  TokenFigmaBindingManifest,
} from '../contracts';
import type { FigmaKitPlan } from '../figma-kit';

export type TokenContractOperationGroup =
  | 'collections'
  | 'component-style-bindings'
  | 'component-typography-bindings'
  | 'effect-styles'
  | 'layout-grid-styles'
  | 'orphaned-variables'
  | 'paint-styles'
  | 'text-styles'
  | 'variables';

export type TokenContractOperationSelection = {
  operationGroups?: readonly TokenContractOperationGroup[];
  operationIds?: readonly string[];
};

export type TokenContractFigmaApplyPlan = Pick<
  TokenCompilePlan,
  | 'applyOperations'
  | 'bindingManifestScope'
  | 'collectionsPlan'
  | 'compilePlanId'
  | 'componentStyleBindingsPlan'
  | 'componentTypographyBindingsPlan'
  | 'effectStylesPlan'
  | 'layoutGridStylesPlan'
  | 'paintStylesPlan'
  | 'removedCollections'
  | 'retiredVariables'
  | 'target'
  | 'textStylesPlan'
  | 'variableReferences'
  | 'variablesPlan'
> & { componentKitPlan?: FigmaKitPlan };

export type TokenContractAgentPreviewPayload = {
  diagnostics: TokenCompilePreviewResult['diagnostics'];
  operationGroups: Array<{
    count: number;
    group: TokenContractOperationGroup;
    operationIds: string[];
  }>;
  summary: {
    collections: number;
    componentStyleBindings: number;
    componentTypographyBindings: number;
    effectStyles: number;
    layoutGridStyles: number;
    paintStyles: number;
    textStyles: number;
    variables: number;
  };
  warnings: TokenCompilePreviewResult['warnings'];
};

export type TokenContractAgentWidgetPayload = {
  kind: 'token-contract-preview-widget';
  payload: TokenContractAgentPreviewPayload;
  version: 1;
};

export type CreateTokenContractPreviewInput = {
  contract: TokenContractV1;
  existingManifest?: TokenFigmaBindingManifest;
  options?: TokenContractCompilePreviewOptions;
};
