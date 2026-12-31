export type FigmaKitVariable = { collectionName: string; variableName: string };
export type FigmaKitLayer = {
  figmaName?: string;
  name: string;
  kind:
    | 'frame'
    | 'text'
    | 'icon'
    | 'ellipse'
    | 'slot'
    | 'rectangle'
    | 'instance'
    | 'vector'
    | 'group';
  source?: Record<string, unknown> & {
    width: number;
    height: number;
    refs?: Record<string, string>;
    master?: string;
    props?: Record<string, string | boolean>;
    overrides?: [number[], Record<string, unknown>][];
    effectStyle?: string;
  };
  icon?: 'plus' | 'check' | 'search' | 'spinner';
  direction?: 'horizontal' | 'vertical';
  align?: 'center' | 'start' | 'end';
  grow?: boolean;
  text?: string;
  textProperty?: string;
  visibleProperty?: string;
  hidden?: boolean;
  textStyle?: string;
  bindings: Record<string, FigmaKitVariable>;
  children?: FigmaKitLayer[];
};
export type FigmaKitVariant = {
  sourceId?: string;
  axes: Record<string, string>;
  root: FigmaKitLayer;
};
export type FigmaKitFamily = {
  figmaName?: string;
  category?: string;
  source?: {
    id: string;
    requires: string[];
    layout?: Record<string, unknown>;
    properties: Record<
      string,
      {
        type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'SLOT';
        defaultValue?: string | boolean;
        slotSettings?: {
          stretchChildOnInsert?: boolean;
          displayEmptyByDefault?: boolean;
          minChildren?: number | null;
          maxChildren?: number | null;
          allowPreferredValuesOnly?: boolean;
        };
        preferredValues?: { type: 'COMPONENT' | 'COMPONENT_SET'; key: string }[];
      }
    >;
  };
  name: string;
  recipe: string;
  variants: FigmaKitVariant[];
};
export type FigmaKitCategory = { id: string; name: string; order: number };
export type FigmaKitPlan = {
  categories?: FigmaKitCategory[];
  schemaVersion: 1;
  families: FigmaKitFamily[];
  dependencies?: FigmaKitFamily[];
  unsupported: string[];
};
