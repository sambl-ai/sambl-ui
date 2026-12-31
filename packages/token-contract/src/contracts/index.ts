// biome-ignore lint/style/noExcessiveLinesPerFile: large public TypeScript contract schema is kept together for a single versioned API surface
export type TokenReferenceValue = `{${string}}`;
export type TokenNumberishExpression =
  number | TokenReferenceValue | `${TokenReferenceValue} ${'+' | '-' | '*' | '/'} ${number}`;

export type CssLengthValue =
  | `${number}px`
  | `${number}rem`
  | `${number}em`
  | `${number}%`
  | `${number}vh`
  | `${number}vw`
  | TokenReferenceValue;

export type CssAngleValue = `${number}deg` | `${number}rad` | `${number}turn` | TokenReferenceValue;

export type TokenTransformObject = {
  rotate?: CssAngleValue;
  scale?: number | TokenReferenceValue;
  'skew-x'?: CssAngleValue;
  'skew-y'?: CssAngleValue;
  'translate-x'?: CssLengthValue;
  'translate-y'?: CssLengthValue;
};

export type TokenBoxShadowObject = {
  'blur-radius'?: CssLengthValue;
  color?: string | TokenReferenceValue;
  inset?: boolean | TokenReferenceValue;
  'offset-x'?: CssLengthValue;
  'offset-y'?: CssLengthValue;
  'spread-radius'?: CssLengthValue;
};

export type TokenColorCompositeValue = {
  alpha: number | TokenReferenceValue;
  color: string | TokenReferenceValue;
};

export type TokenColorValue = string | TokenReferenceValue | TokenColorCompositeValue;

export type TokenModesValueType =
  'boolean' | 'box-shadow' | 'color' | 'modes' | 'number' | 'string' | 'timing' | 'transform';

export type TokenModesValue = {
  collection: string;
  values: Record<
    string,
    | boolean
    | number
    | string
    | TokenBoxShadowObject
    | TokenColorCompositeValue
    | TokenModesValue
    | TokenTransformObject
    | TokenReferenceValue
  >;
  valueType: TokenModesValueType;
};

export type TokenLeaf =
  | {
      description?: string;
      type: 'boolean';
      value: boolean | TokenReferenceValue;
    }
  | {
      description?: string;
      type: 'box-shadow';
      value: TokenBoxShadowObject | TokenReferenceValue;
    }
  | {
      description?: string;
      type: 'color';
      value: TokenColorValue;
    }
  | {
      description?: string;
      type: 'number';
      value: TokenNumberishExpression;
    }
  | {
      description?: string;
      type: 'string';
      value: string | TokenReferenceValue;
    }
  | {
      description?: string;
      type: 'timing';
      value: number | TokenReferenceValue;
    }
  | {
      description?: string;
      type: 'transform';
      value: TokenTransformObject | TokenReferenceValue;
    }
  | {
      description?: string;
      type: 'modes';
      value: TokenModesValue;
    };

export type TokenStateName = 'disabled' | 'focus' | 'hover' | 'press' | `custom-${string}`;

export type TokenStateStyleProp =
  | 'background-color'
  | 'border-color'
  | 'border-width'
  | 'box-shadow'
  | 'color'
  | 'opacity'
  | 'outline-color'
  | 'outline-width'
  | 'transform';

export type TokenScale = Record<string, TokenLeaf>;

export type TokenPaletteScale = Record<string, TokenLeaf>;
export type TokenPaletteSection = Record<string, TokenPaletteScale>;

export type TokenCoreSection = {
  breakpoints?: TokenScale;
  custom?: Record<string, TokenScale>;
  typography?: Record<string, TokenLeaf | Record<string, TokenLeaf>>;
  opacity?: TokenScale;
  palette: TokenPaletteSection;
  radius?: TokenScale;
  size?: TokenScale;
  space?: TokenScale;
  stroke?: TokenScale;
  timing?: TokenScale;
};

/** Canonical pixel boundaries are numbers. Pixel strings are accepted from legacy contracts;
 * explicit rem and em values retain their units. */
export type TokenMediaWidth = number | `${number}px` | `${number}rem` | `${number}em`;

export type TokenMediaBounds = { minWidth?: TokenMediaWidth; maxWidth?: TokenMediaWidth };

export type TokenModeCollectionDefinition = {
  modes: string[];
  /** A single collection owns each role. Unassigned media settings remain saved for reuse. */
  role?: 'media' | 'platform' | null;
  /** A platform entry overrides the common bounds for that platform. */
  media?: {
    breakpoints: Record<
      string,
      TokenMediaBounds & { platforms?: Record<string, TokenMediaBounds> }
    >;
  };
};

export type TokenModeCollectionsSection = Record<string, TokenModeCollectionDefinition>;

export type TokenContractMetadata = {
  /** User-selected values for native variables remaining in a removed collection. */
  collectionMigrations?: Record<string, { sourceMode: string; targetCollection: 'core' }>;
  semanticColorScopes?: Record<string, TokenFigmaVariableScope[]>;
};

export type TokenSemanticValue =
  | TokenLeaf
  | TokenSemanticValue[]
  | {
      [key: string]: TokenSemanticValue | boolean | number | string | undefined;
    };

export type TokenSemanticSection = Record<string, TokenSemanticValue>;

export type TokenSemanticTypographyVariableProperty =
  'font-family' | 'font-size' | 'font-style' | 'font-weight' | 'letter-spacing' | 'line-height';

export type TokenTextDecoration = 'none' | 'strikethrough' | 'underline';
export type TokenTextDecorationStyle = 'dotted' | 'solid' | 'wavy';
export type TokenTextDecorationThickness = 'auto' | number | `${number}%` | `${number}px`;
export type TokenTextTransform =
  'capitalize' | 'lowercase' | 'none' | 'small-caps' | 'small-caps-forced' | 'uppercase';

/**
 * A semantic typography preset lives below a required category with any number of optional
 * naming segments. TokenLeaf properties compile to Figma Variables and a bound Text Style. Raw
 * text settings configure only the Text Style and never create Variables.
 */
export type TokenSemanticTypographyPreset = Partial<
  Record<TokenSemanticTypographyVariableProperty, TokenLeaf>
> & {
  'text-decoration'?: TokenTextDecoration;
  'text-decoration-style'?: TokenTextDecorationStyle;
  'text-decoration-thickness'?: TokenTextDecorationThickness;
  'text-transform'?: TokenTextTransform;
};

export type TokenSemanticTypographyNode =
  TokenSemanticTypographyPreset | { [segment: string]: TokenSemanticTypographyNode };

export type TokenSemanticTypographySection = Record<string, TokenSemanticTypographyNode>;

export type TokenExtendsSpec = {
  exclude?: string[];
  path: TokenReferenceValue;
};

export type TokenLayerStyles = Record<string, TokenLeaf>;

export type TokenLayerNodeType =
  | 'COMPONENT'
  | 'ELLIPSE'
  | 'FRAME'
  | 'GROUP'
  | 'INSTANCE'
  | 'LINE'
  | 'POLYGON'
  | 'RECTANGLE'
  | 'SECTION'
  | 'STAR'
  | 'TEXT'
  | 'VECTOR';

export type TokenLayerDescriptor = {
  /** Native display name only. On root this names the Figma master. */
  figmaNaming?: string;
  /** Compose the full anatomy of another component without copying its tokens. */
  extends?:
    | `components.${'items' | 'shared'}.${string}`
    | `{components.${'items' | 'shared'}.${string}}`;
  name?: string;
  nodeType?: TokenLayerNodeType;
  role?: string;
};

export type TokenLayerDefinitions = Record<string, TokenLayerDescriptor>;

export type TokenLayerStylesByLayer = Record<string, TokenLayerStyles>;

export type TokenComponentSizeValue = {
  extends?: TokenExtendsSpec;
  [layerName: string]: TokenExtendsSpec | TokenLayerStyles | TokenLeaf | undefined;
};

/** Native component sizes may be named recipes, direct layer properties or helper tokens. */
export type TokenComponentSizeSection = Record<string, TokenComponentSizeValue | TokenLeaf>;

export type TokenComponentThemeVariantValue = {
  extends?: TokenExtendsSpec;
  [layerName: string]: TokenExtendsSpec | TokenLayerStyles | undefined;
};

export type TokenComponentThemeValue = {
  base: TokenLayerStylesByLayer;
  variants?: Record<string, TokenComponentThemeVariantValue>;
};

export type TokenStateLayerOverrides = TokenLayerStylesByLayer;

export type TokenStateGroupDefinition = {
  priority: number;
  values: Record<string, number>;
};

export type TokenStateSchema = {
  groups: Record<string, TokenStateGroupDefinition>;
};

export type TokenStateRulesMap = Record<string, TokenStateLayerOverrides>;

/** Declared variant axes; values and axes are component-specific. */
export type TokenComponentDimensions = Record<string, string[]>;

export type TokenComponentSelection = {
  dimensions?: Record<string, string>;
  states?: Record<string, string>;
  theme?: string;
  size?: string;
};

export type TokenComponentRuleMetadata = {
  /** Reference in the form categoryID:<opaque registry key>. Omission resolves to Unsorted. */
  category?: string;
  /** Presence opts into declared-axis resolution and canonical Figma naming. */
  dimensions?: TokenComponentDimensions;
  /** Explicit order, containing each declared dimension exactly once. */
  dimensionOrder?: string[];
};

export type TokenComponentSharedValue = TokenComponentRuleMetadata & {
  theme?: Record<string, TokenComponentThemeValue>;
  states?: TokenStateRulesMap;
  layers: TokenLayerDefinitions;
  size: TokenComponentSizeSection;
};

export type TokenComponentValue = TokenComponentRuleMetadata & {
  layers: TokenLayerDefinitions;
  shared?: Record<string, TokenReferenceValue>;
  size: TokenComponentSizeSection;
  states?: TokenStateRulesMap;
  theme: Record<string, TokenComponentThemeValue>;
};

export type TokenComponentCategory = {
  name: string;
  order: number;
};

export type TokenComponentsSection = {
  /** Keys are unprefixed stable IDs. Older projects may have no registry. */
  categories?: Record<string, TokenComponentCategory>;
  items: Record<string, TokenComponentValue>;
  stateSchema?: TokenStateSchema;
  shared?: Record<string, TokenComponentSharedValue>;
};

export type TokenServiceSection = {
  __needs_review: {
    boolean: Extract<TokenLeaf, { type: 'boolean' }>;
    color: Extract<TokenLeaf, { type: 'color' }>;
    number: Extract<TokenLeaf, { type: 'number' }>;
    string: Extract<TokenLeaf, { type: 'string' }>;
  };
  defaults: {
    boolean: Extract<TokenLeaf, { type: 'boolean' }>;
    color: Extract<TokenLeaf, { type: 'color' }>;
    number: Extract<TokenLeaf, { type: 'number' }>;
    string: Extract<TokenLeaf, { type: 'string' }>;
  };
};

export type TokenContractV1 = {
  components: TokenComponentsSection;
  core: TokenCoreSection;
  metadata?: TokenContractMetadata;
  modeCollections: TokenModeCollectionsSection;
  schemaVersion: 1;
  semantic: TokenSemanticSection;
  service?: TokenServiceSection;
};

export type TokenContractRevision = {
  baseRevisionId?: string;
  changeSummary?: string;
  createdAt: string;
  createdBy?: string;
  projectId: string;
  revisionId: string;
  schemaVersion: 1;
};

export type TokenContractCurrent = {
  contract: TokenContractV1;
  projectId: string;
  revisionId: string;
  schemaVersion: 1;
  updatedAt: string;
};

export type TokenContractRevisionsInput = {
  limit?: number;
  offset?: number;
};

export type TokenContractChunk = {
  chunk: unknown;
  path: string;
  projectId: string;
  revisionId: string;
};

export type TokenContractPatchOp =
  | {
      op: 'delete';
      path: string;
    }
  | {
      op: 'merge';
      path: string;
      value: unknown;
    }
  | {
      op: 'set';
      path: string;
      value: unknown;
    };

export type TokenContractPatchRequest = {
  baseRevisionId: string;
  clientMutationId?: string;
  ops: TokenContractPatchOp[];
};

export type TokenContractIssueCode =
  | 'CONFLICT_BINDING_MANIFEST'
  | 'CONFLICT_REVISION'
  | 'CYCLE_DETECTED'
  | 'EXTENDS_INVALID'
  | 'MODE_SUPPORT_REQUIRED'
  | 'MODE_UNSUPPORTED'
  | 'REF_NOT_FOUND'
  | 'SCHEMA_INVALID'
  | 'STALE_FIGMA_BINDING'
  | 'TYPE_MISMATCH';

export type TokenContractValidationIssue = {
  code: TokenContractIssueCode;
  details?: Record<string, unknown>;
  message: string;
  path: string;
  severity: 'error' | 'warning';
};

export type TokenContractPatchResponse = {
  appliedOps: number;
  changedPaths: string[];
  diagnostics: TokenContractValidationIssue[];
  newRevisionId: string;
  normalizedChunk: unknown;
  projectId: string;
  warnings: TokenContractValidationIssue[];
};

export type TokenValidationResult = {
  issues: TokenContractValidationIssue[];
  valid: boolean;
};

export type TokenFigmaBindingCollection = {
  collectionName: string;
  contractPath: string;
  defaultMode: string;
  figmaCollectionId: string;
  /** Modes authored by this contract; omitted legacy ownership never authorizes deletion. */
  managedModes?: string[];
  modeIdsByName: Record<string, string>;
};

/** Exact source and multiplier; the rounded helper name is not sufficient to recover opacity. */
export type TokenFigmaAlphaProxy = { sourcePath: string; alpha: number };

export type TokenFigmaAlphaProxyRecovery = {
  sourcePath: string;
  sourceVariableId: string;
  helperVariableId: string;
  assumedAlpha: number;
};

export type TokenFigmaBindingVariableDetails = {
  aliasPreserved: boolean;
  alphaProxy?: TokenFigmaAlphaProxy;
  compatibilityBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  /** Sources retained only until every consumer has been remapped and verified. */
  pendingMigrationBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  codeSyntaxByPlatform?: Partial<Record<TokenFigmaCodeSyntaxPlatform, string>>;
  dependencyPaths: string[];
  figmaCollectionId: string;
  figmaVariableId: string;
  figmaOnly: boolean;
  inspectorHidden: boolean;
  materialized: boolean;
  modeDependencies: string[];
  modeDomain: string;
  resolvedType: TokenFigmaVariableResolvedType;
  scopes: TokenFigmaVariableScope[];
  status: 'active' | 'orphaned';
  tokenPath: string;
  tokenType: TokenModesValueType;
  variableName: string;
};

/** Identity retained after contract removal until native deletion is confirmed. */
export type TokenFigmaOrphanedVariableBinding = {
  alphaProxy?: TokenFigmaAlphaProxy;
  status: 'orphaned';
  tokenPath: string;
  figmaCollectionId: string;
  figmaVariableId: string;
  compatibilityBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  pendingMigrationBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
};

export type TokenFigmaBindingVariable =
  TokenFigmaBindingVariableDetails | TokenFigmaOrphanedVariableBinding;

export type TokenFigmaBindingTextStyle = {
  dependencyPaths: string[];
  figmaTextStyleId: string;
  status: 'active' | 'orphaned';
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenFigmaBindingStyle = {
  dependencyPaths: string[];
  figmaStyleId: string;
  status: 'active' | 'orphaned';
  styleKind: 'effect' | 'layout-grid' | 'paint';
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenFigmaBindingComponentStyle = {
  appliedNodeIds: string[];
  componentName: string;
  figmaStyleId: string;
  layerName?: string;
  operationId: string;
  status: 'active' | 'orphaned';
  styleKind: 'effect' | 'layout-grid' | 'paint';
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenFigmaBindingComponentTypography = {
  appliedNodeIds: string[];
  componentName: string;
  dependencyPaths: string[];
  figmaTextStyleId: string;
  layerName?: string;
  operationId: string;
  status: 'active' | 'orphaned';
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenFigmaBindingManifest = {
  collections: Record<string, TokenFigmaBindingCollection>;
  /**
   * Optional to preserve snapshots created before component bindings were
   * tracked. Keys are compile operation IDs, which are stable selectors for a
   * component/layer/style target.
   */
  componentStyleBindings?: Record<string, TokenFigmaBindingComponentStyle>;
  componentTypographyBindings?: Record<string, TokenFigmaBindingComponentTypography>;
  /** Opaque compile projection identifier. */
  compilePlanId?: string;
  contractRevisionId: string;
  effectStyles?: Record<string, TokenFigmaBindingStyle>;
  fileKey: string;
  /**
   * True when the most recent manifest commit covered only a subset of the
   * compile plan or file-integrity drift requires a full reconciliation.
   * Omitted manifests are treated as fully applied for backwards compatibility.
   */
  hasUnappliedOperations?: boolean;
  layoutGridStyles?: Record<string, TokenFigmaBindingStyle>;
  manifestRevisionId: string;
  paintStyles?: Record<string, TokenFigmaBindingStyle>;
  projectId: string;
  /** Legacy Figma-only alpha proxies awaiting an explicit, safe cleanup. */
  retiredVariables?: Record<
    string,
    { alphaProxy?: TokenFigmaAlphaProxy; figmaCollectionId: string; figmaVariableId: string }
  >;
  textStyles: Record<string, TokenFigmaBindingTextStyle>;
  updatedAt: string;
  variables: Record<string, TokenFigmaBindingVariable>;
};

export type TokenFigmaCodeSyntaxPlatform = 'ANDROID' | 'WEB' | 'iOS';

export type TokenFigmaVariableResolvedType = 'BOOLEAN' | 'COLOR' | 'FLOAT' | 'STRING' | 'TIMING';

export type TokenFigmaVariableScope =
  | 'ALL_SCOPES'
  | 'ALL_FILLS'
  | 'CORNER_RADIUS'
  | 'EFFECT_COLOR'
  | 'EFFECT_FLOAT'
  | 'FONT_FAMILY'
  | 'FONT_SIZE'
  | 'FONT_STYLE'
  | 'FONT_WEIGHT'
  | 'FRAME_FILL'
  | 'GAP'
  | 'LETTER_SPACING'
  | 'LINE_HEIGHT'
  | 'OPACITY'
  | 'PARAGRAPH_INDENT'
  | 'PARAGRAPH_SPACING'
  | 'SHAPE_FILL'
  | 'STROKE_COLOR'
  | 'STROKE_FLOAT'
  | 'TEXT_CONTENT'
  | 'TEXT_FILL'
  | 'WIDTH_HEIGHT';

export type TokenCompilePreviewTarget = {
  fileKey: string;
  kind: 'figma-variables';
  uiKitPlatforms?: TokenFigmaCodeSyntaxPlatform[];
};

export type TokenContractCompilePreviewOptions = {
  baseManifestRevisionId?: string;
  changedPaths?: string[];
  target?: TokenCompilePreviewTarget;
};

export type TokenVariableValue =
  | boolean
  | number
  | string
  | {
      a?: number;
      b: number;
      g: number;
      r: number;
      type: 'color';
    }
  | {
      collectionName?: string;
      ref: string;
      type: 'alias';
    };

export type TokenCompileCollectionPlan = {
  collectionKey: string;
  collectionName: string;
  contractPath: string;
  defaultMode: string;
  existingCollectionId?: string;
  modes: string[];
  operationId: string;
  removedModeIds?: string[];
};

export type TokenCompileRemovedCollectionPlan = {
  /** Managed identities must only move through their selected variable operations. */
  protectedVariableIds: string[];
  sourceCollectionId: string;
  sourceCollectionName: string;
  sourceModeId: string;
  sourceModeName: string;
  targetCollectionName: 'core';
  targetCollectionId?: string;
};

export type TokenCompileVariablePlan = {
  aliasPreserved: boolean;
  alphaProxy?: TokenFigmaAlphaProxy;
  /** Recover the exact multiplier from native values before applying any mutations. */
  alphaProxyRecovery?: TokenFigmaAlphaProxyRecovery;
  collectionMigration?: { sourceCollectionId: string; sourceVariableId: string };
  codeSyntaxByPlatform?: Partial<Record<TokenFigmaCodeSyntaxPlatform, string>>;
  collectionKey: string;
  collectionName: string;
  compatibilityBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  pendingMigrationBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  dependencyPaths: string[];
  existingCollectionId?: string;
  existingVariableId?: string;
  figmaOnly: boolean;
  inspectorHidden: boolean;
  materialized: boolean;
  modeDependencies: string[];
  operationId: string;
  resolvedType: TokenFigmaVariableResolvedType;
  scopes: TokenFigmaVariableScope[];
  tokenPath: string;
  tokenType: TokenModesValueType;
  valuesByMode: Record<string, TokenVariableValue>;
  variableName: string;
};

export type TokenCompileVariableReference = {
  collectionName: string;
  figmaCollectionId: string;
  figmaVariableId: string;
  requiredByOperationIds: string[];
  tokenPath: string;
  variableName: string;
};

export type TokenCompileApplyOperation =
  | {
      collectionName: string;
      operationId: string;
      operationType: 'upsert-collection';
    }
  | {
      operationId: string;
      operationType: 'upsert-variable';
      tokenPath: string;
      variableName: string;
    }
  | {
      operationId: string;
      operationType: 'mark-orphaned';
      tokenPath: string;
    }
  | {
      operationId: string;
      operationType: 'cleanup-retired-variable';
      tokenPath: string;
    }
  | {
      operationId: string;
      operationType: 'upsert-text-style';
      styleName: string;
      stylePath: string;
    }
  | {
      operationId: string;
      operationType: 'upsert-paint-style';
      styleName: string;
      stylePath: string;
    }
  | {
      operationId: string;
      operationType: 'upsert-effect-style';
      styleName: string;
      stylePath: string;
    }
  | {
      operationId: string;
      operationType: 'upsert-layout-grid-style';
      styleName: string;
      stylePath: string;
    }
  | {
      componentName: string;
      operationId: string;
      operationType: 'apply-component-typography';
      styleName: string;
      tokenPath: string;
    }
  | {
      componentName: string;
      operationId: string;
      operationType: 'apply-component-style';
      styleKind: 'effect' | 'layout-grid' | 'paint';
      styleName: string;
      tokenPath: string;
    };

export type TokenExpectedBindingChanges = {
  collections: Record<string, 'create' | 'update'>;
  orphanedVariables: string[];
  variables: Record<string, 'create' | 'update'>;
};

export type TokenCompileCollection = {
  collectionName: string;
  modes: string[];
  variables: Array<{
    name: string;
    type: TokenFigmaVariableResolvedType;
    valuesByMode: Record<string, string | number | boolean>;
  }>;
};

export type TokenCompileComponent = {
  componentName: string;
  stateGroups: string[];
  themes: string[];
  variants: string[];
};

export type TokenCompileTextStylePlan = {
  dependencyPaths: string[];
  existingTextStyleId?: string;
  operationId: string;
  properties: Record<string, unknown>;
  styleName: string;
  stylePath: string;
  tokenPath: string;
  variableRefsByProperty?: Record<string, string>;
};

export type TokenCompileComponentTypographyBindingPlan = {
  componentName: string;
  existingNodeIds?: string[];
  layerName?: string;
  operationId: string;
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenCompilePaintStylePlan = {
  dependencyPaths: string[];
  existingPaintStyleId?: string;
  operationId: string;
  paints: unknown[];
  styleName: string;
  stylePath: string;
  tokenPath: string;
  variableRefsByProperty?: Record<string, string>;
};

export type TokenCompileEffectStylePlan = {
  dependencyPaths: string[];
  existingEffectStyleId?: string;
  effects: unknown[];
  operationId: string;
  styleName: string;
  stylePath: string;
  tokenPath: string;
  variableRefsByProperty?: Record<string, string>;
};

export type TokenCompileLayoutGridStylePlan = {
  dependencyPaths: string[];
  existingLayoutGridStyleId?: string;
  layoutGrids: unknown[];
  operationId: string;
  styleName: string;
  stylePath: string;
  tokenPath: string;
  variableRefsByProperty?: Record<string, string>;
};

export type TokenCompileComponentStyleBindingPlan = {
  componentName: string;
  existingNodeIds?: string[];
  layerName?: string;
  operationId: string;
  styleKind: 'effect' | 'layout-grid' | 'paint';
  styleName: string;
  stylePath: string;
  tokenPath: string;
};

export type TokenCompilePlan = {
  applyOperations?: TokenCompileApplyOperation[];
  capabilitiesRequired?: {
    supportsTimingVariables?: boolean;
  };
  componentStyleBindingsPlan?: TokenCompileComponentStyleBindingPlan[];
  componentTypographyBindingsPlan?: TokenCompileComponentTypographyBindingPlan[];
  collections: TokenCompileCollection[];
  collectionsPlan?: TokenCompileCollectionPlan[];
  compilePlanId: string;
  components: TokenCompileComponent[];
  effectStylesPlan?: TokenCompileEffectStylePlan[];
  expectedBindingChanges?: TokenExpectedBindingChanges;
  layoutGridStylesPlan?: TokenCompileLayoutGridStylePlan[];
  modeSupportRequired: boolean;
  paintStylesPlan?: TokenCompilePaintStylePlan[];
  removedCollections?: TokenCompileRemovedCollectionPlan[];
  retiredVariables?: Array<{
    /** Explicit deletion of a token identity owned by this project manifest. */
    managed?: boolean;
    figmaCollectionId: string;
    figmaVariableId: string;
    tokenPath: string;
  }>;
  /**
   * States whether this preview represents the complete contract projection or
   * only the dependency closure of changed paths. Consumers must not use a
   * scoped projection to reconcile a persisted Figma binding manifest.
   */
  bindingManifestScope?: TokenFigmaBindingManifestCommitScope;
  target?: TokenCompilePreviewTarget;
  textStylesPlan?: TokenCompileTextStylePlan[];
  /** Persisted IDs for unchanged variables referenced by this apply delta. */
  variableReferences?: TokenCompileVariableReference[];
  variablesPlan?: TokenCompileVariablePlan[];
};

export type TokenCompilePreviewResult = {
  diagnostics: TokenContractValidationIssue[];
  plan: TokenCompilePlan;
  warnings: TokenContractValidationIssue[];
};

export type TokenFigmaApplyOperationResult = {
  alphaProxy?: TokenFigmaAlphaProxy;
  appliedNodeIds?: string[];
  collectionId?: string;
  compatibilityBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  deletedVariableIds?: string[];
  pendingMigrationBindings?: Array<{ figmaCollectionId: string; figmaVariableId: string }>;
  modeIdsByName?: Record<string, string>;
  operationId: string;
  status: 'created' | 'orphaned' | 'skipped' | 'updated';
  styleId?: string;
  styleKind?: 'effect' | 'layout-grid' | 'paint';
  textStyleId?: string;
  variableId?: string;
  warnings?: TokenContractValidationIssue[];
};

/**
 * A full reconciliation rebuilds the persisted binding map from the current
 * contract projection. A scoped patch only updates the operations it applied.
 */
export type TokenFigmaBindingManifestCommitScope = 'full-reconciliation' | 'scoped-patch';

export type TokenFigmaBindingManifestCommitRequest = {
  /**
   * Set to false when operationResults represent only a targeted subset of the
   * compile plan. Omit or set to true after a full apply.
   */
  appliedAllOperations?: boolean;
  baseManifestRevisionId?: string;
  componentStyleBindingsPlan?: TokenCompileComponentStyleBindingPlan[];
  componentTypographyBindingsPlan?: TokenCompileComponentTypographyBindingPlan[];
  /**
   * Explicit reconciliation semantics. Optional for compatibility with older
   * callers; omitted payloads retain the legacy appliedAllOperations behavior.
   */
  commitScope?: TokenFigmaBindingManifestCommitScope;
  collectionsPlan?: TokenCompileCollectionPlan[];
  compilePlanId: string;
  contractRevisionId: string;
  fileKey: string;
  effectStylesPlan?: TokenCompileEffectStylePlan[];
  layoutGridStylesPlan?: TokenCompileLayoutGridStylePlan[];
  operationResults: TokenFigmaApplyOperationResult[];
  paintStylesPlan?: TokenCompilePaintStylePlan[];
  retiredVariableResults?: Array<{
    status: 'deleted' | 'in-use' | 'missing';
    tokenPath: string;
    variableId: string;
  }>;
  textStylesPlan?: TokenCompileTextStylePlan[];
  variablesPlan?: TokenCompileVariablePlan[];
};

export type TokenFigmaBindingManifestCommitResponse = {
  diagnostics: TokenContractValidationIssue[];
  manifest: TokenFigmaBindingManifest;
  warnings: TokenContractValidationIssue[];
};
