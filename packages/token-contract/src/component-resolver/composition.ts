import type {
  TokenComponentSelection,
  TokenContractV1,
  TokenLayerStylesByLayer,
} from '../contracts';
import { parseComponentLayerReference } from '../internal/component-layer-reference';
import type { ComponentDefinition } from '../internal/component-rules';
import type { TokenComponentResolution } from './types';

type Resolve = (
  name: string,
  selection: TokenComponentSelection,
  section: 'items' | 'shared',
  ancestors: ReadonlySet<string>,
) => TokenComponentResolution;

/** Parent selection flows only into axes actually declared by the child. */
function childSelection(component: ComponentDefinition, selection: TokenComponentSelection) {
  return {
    size: selection.size && component.size[selection.size] ? selection.size : undefined,
    theme: selection.theme && component.theme?.[selection.theme] ? selection.theme : undefined,
    states: selection.states,
    dimensions: Object.fromEntries(
      Object.entries(selection.dimensions ?? {}).filter(([axis, value]) =>
        component.dimensions?.[axis]?.includes(value),
      ),
    ),
  };
}

export function resolveComposedLayers(
  contract: TokenContractV1,
  component: ComponentDefinition,
  selection: TokenComponentSelection,
  ancestors: ReadonlySet<string>,
  resolve: Resolve,
): TokenComponentResolution {
  const layers: TokenLayerStylesByLayer = {};
  const issues: TokenComponentResolution['issues'] = [];
  const matchedRulePaths: string[] = [];
  for (const [slot, descriptor] of Object.entries(component.layers)) {
    const target = parseComponentLayerReference(descriptor.extends);
    if (!target) continue;
    const [, section, name] = target.split('.');
    if ((section !== 'items' && section !== 'shared') || !name) continue;
    const child = contract.components[section]?.[name];
    if (!child) continue;
    const result = resolve(name, childSelection(child, selection), section, ancestors);
    issues.push(...result.issues);
    matchedRulePaths.push(...result.matchedRulePaths);
    for (const [childSlot, properties] of Object.entries(result.layers)) {
      layers[childSlot === 'root' ? slot : `${slot}.${childSlot}`] = properties;
    }
  }
  return { layers, issues, matchedRulePaths };
}
