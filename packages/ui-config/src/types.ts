import type { TokenContractV1, TokenContractValidationIssue } from '@sambl/token-contract';

export type UiStyle = Record<string, unknown>;
export type UiSlotStyles = Record<string, UiStyle>;

export type StyleTokens = Record<string, Record<string, string>>;
export type StyleCondition = { query: string; selector?: string };
export type StyleConditions = Record<string, StyleCondition[]>;

export type RecipeCssTemplates = {
  className: string;
  defaults: Record<string, string>;
  base: Record<string, string>;
  variants: Record<string, Record<string, Record<string, string>>>;
  /** Static builds keep slot names in place of the responsive CSS templates. */
  staticSlots?: readonly string[];
  compounds: Array<{
    when: Record<string, string>;
    css: Record<string, string>;
    slots?: readonly string[];
  }>;
  diagnostics: string[];
};

export type UiComponentConfig = {
  /** Contract layer to Ark/UI recipe slot. Unlisted layers retain their names. */
  slots?: Record<string, string>;
  /** Contract layer styles that target a pseudo element on the mapped slot. */
  layerSelectors?: Record<string, string>;
  /** Per-layer source property to CSS property mapping. */
  propertyMap?: Record<string, Record<string, string>>;
  /** Paths to semantic typography presets, either once or by component size. */
  typography?: Record<string, string | Record<string, string>>;
  /** Dimension selecting typography mappings; defaults to the component size axis. */
  typographyAxis?: string;
  /** Structural CSS for slots, applied before contract values. */
  base?: UiSlotStyles;
  /** Extra authored Panda variants, merged after contract variants. */
  variants?: Record<string, Record<string, UiSlotStyles>>;
  defaultVariants?: Record<string, string>;
  /** Custom state group/value to CSS selector. */
  stateSelectors?: Record<string, Record<string, string>>;
  /** Per-slot override for state CSS selectors when Ark attaches data attrs to another part. */
  stateSelectorsBySlot?: Record<string, Record<string, Record<string, string>>>;
};

export type UiConfig = {
  components?: Record<string, UiComponentConfig>;
  /** Named mode conditions, e.g. theme.dark -> `[data-theme=dark] &`. */
  modeSelectors?: Record<string, Record<string, string>>;
};

export type UiConfigDiagnostic = TokenContractValidationIssue;

export type UiRecipeMetadata = {
  component: string;
  section: 'items' | 'shared';
  slots: string[];
  variants: Record<string, string[]>;
  /** Layer slot to child recipe key. Child CSS stays in its own recipe. */
  compositions?: Record<string, string>;
};

export type UiConfigCompilation = {
  files: Record<string, string>;
  diagnostics: UiConfigDiagnostic[];
  metadata: { recipes: UiRecipeMetadata[]; platform?: UiPlatformSelection };
  /** Portable data consumed by SamblProvider; no UI runtime or compiler dependency. */
  runtimeConfig?: UiRuntimeConfig;
};

export type UiPlatformSelection = { collection: string; mode: string };

export type UiRuntimeConfig = {
  platform?: UiPlatformSelection;
  styleTokens: StyleTokens;
  conditions: StyleConditions;
  typography: Record<string, string>;
  typographyValues: Record<string, Record<string, string>>;
  recipeDefinitions: Record<
    string,
    {
      css: Omit<RecipeCssTemplates, 'diagnostics'>;
      variantKeys: string[];
      variantMap: Record<string, string[]>;
    }
  >;
  css: string;
};

/** One use of a public component. A null axis is unknown, a null alternative selects its default. */
export type UiRecipeSite = {
  component: string;
  part: string;
  props: Record<string, readonly (string | null)[] | null>;
  responsive?: boolean;
};

export type UiRecipeIncludes = Readonly<
  Record<
    string,
    {
      include: readonly Readonly<Record<string, string>>[];
    }
  >
>;

/** Build-time selection. Include extra Core tokens and presets for computed style props. */
export type UiRuntimeUsage = {
  components: readonly string[];
  /** Additional combinations by public name, part (Chips.Item), or recipe key. */
  recipes?: UiRecipeIncludes;
  /** Static analysis sites. Components without known sites keep their complete recipes. */
  sites?: readonly UiRecipeSite[];
  tokens?: readonly string[];
  presets?: readonly string[];
};

export type UiConfigCompilerOptions = { platform?: string };
export type UiConfigPlatformCompilations = Record<string, UiConfigCompilation>;

export type UiConfigCompiler = (
  contract: TokenContractV1,
  config?: UiConfig,
  options?: UiConfigCompilerOptions,
) => UiConfigCompilation;
