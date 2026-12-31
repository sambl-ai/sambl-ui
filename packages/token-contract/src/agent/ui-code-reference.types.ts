import type {
  TokenComponentCategory,
  TokenComponentDimensions,
  TokenLayerDefinitions,
} from '../contracts';
export type PropDefinition = {
  values: readonly string[];
  acceptsCustom?: boolean;
  type?: 'boolean' | 'number';
};
export type UiCodeComponentSection = 'items' | 'shared' | 'library';

export type UiCodeComponentSummary = {
  name: string;
  section: UiCodeComponentSection;
  dimensions: string[];
  sizes: string[];
  matchedParts?: string[];
};

export type UiCodeComponentReference = UiCodeComponentSummary & {
  category?: TokenComponentCategory & { id: string };
  schemaVersion: 1;
  dimensionOrder: string[];
  dimensionValues: TokenComponentDimensions;
  themes: string[];
  layers: TokenLayerDefinitions;
  variantSelectors: string[];
  stateSelectors: string[];
  stateGroups: Record<string, string[]>;
  composes: Array<{ layer: string; component: string; section: UiCodeComponentSection }>;
  usedBy: Array<{ component: string; layer: string; section: UiCodeComponentSection }>;
  publicProps?: Record<string, PropDefinition>;
  partProps?: Record<string, Record<string, PropDefinition>>;
};

export type UiCodeReferenceSnapshot = {
  kind: 'sambl-ui-code-reference';
  schemaVersion: 1;
  components: UiCodeComponentReference[];
  publicApi?: UiCodeApiManifest;
};

export type UiCodeApiManifest = {
  schemaVersion: 1;
  package?: { name: '@sambl/ui'; version: string };
  components: Readonly<
    Record<
      string,
      {
        exportName: string;
        parts: readonly string[];
        rootElement?: string;
        axisSources?: Readonly<Record<string, string>>;
        props?: Readonly<Record<string, PropDefinition>>;
        partProps?: Readonly<Record<string, Readonly<Record<string, PropDefinition>>>>;
      }
    >
  >;
};
