import type { TokenComponentResolution } from '../component-resolver';
import type { FigmaKitLayer, FigmaKitVariable } from './types';

const fields: Record<string, string[]> = {
  'background-color': ['fill'],
  'border-color': ['stroke'],
  'border-width': ['strokeWeight'],
  'border-radius': ['cornerRadius'],
  'corner-radius': ['cornerRadius'],
  'min-width': ['minWidth'],
  'min-height': ['minHeight'],
  'min-size': ['minWidth', 'minHeight'],
  width: ['width'],
  height: ['height'],
  size: ['width', 'height'],
  gap: ['itemSpacing'],
  opacity: ['opacity'],
  padding: ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'],
  'padding-inline': ['paddingLeft', 'paddingRight'],
  'padding-block': ['paddingTop', 'paddingBottom'],
  'padding-inline-start': ['paddingLeft'],
  'padding-inline-end': ['paddingRight'],
  'padding-block-start': ['paddingTop'],
  'padding-block-end': ['paddingBottom'],
};

export type Bindings = FigmaKitLayer['bindings'];
export type Variables = ReadonlyMap<string, FigmaKitVariable>;
export function layerBindings(result: TokenComponentResolution, variables: Variables) {
  // Keep the winning local assignment, even when two slots share the same semantic alias.
  const lookup = (layer: string, property: string) => {
    for (let i = result.matchedRulePaths.length - 1; i >= 0; i--) {
      const ref = variables.get([result.matchedRulePaths[i], layer, property].join('.'));
      if (ref) return ref;
    }
    return undefined;
  };
  const bind = (layer: string): Bindings => {
    const bindings: Bindings = {};
    for (const key of Object.keys(result.layers[layer] ?? {})) {
      const targets = Object.hasOwn(fields, key) ? fields[key] : undefined;
      if (!targets) continue;
      const variable = lookup(layer, key);
      if (!variable) throw new Error(`Unresolved Figma component token ${layer}.${key}`);
      for (const target of targets) bindings[target] = variable;
    }
    return bindings;
  };
  const ink = (...names: string[]): Bindings => {
    for (const name of names) {
      const fill = lookup(name, 'color') ?? variables.get(name);
      if (fill) return { fill };
    }
    return {};
  };
  return { bind, ink };
}
export type LayerBindings = ReturnType<typeof layerBindings>;
