import type { TokenContractV1 } from '../contracts';
import { componentSelectorSegments, parseComponentSelector } from '../internal/component-selectors';

/** Returns null for legacy contracts so their established native names remain unchanged. */
export const declaredComponentVariableName = (
  contract: TokenContractV1 | undefined,
  tokenPath: string,
): string | null => {
  const parts = tokenPath.split('.');
  const section = parts[1];
  const name = parts[2];
  if (parts[0] !== 'components' || !name || (section !== 'items' && section !== 'shared'))
    return null;
  const component = contract?.components[section]?.[name];
  if (component?.dimensions === undefined) return null;
  const prefix = [section === 'shared' ? 'shared-components' : 'components', name];
  if (parts[3] === 'size') return [...prefix, ...parts.slice(3)].join('/');
  let selector = new Map<string, string>();
  let layerParts: string[];
  if (parts[3] === 'states') {
    const parsed = parseComponentSelector(parts[4] ?? '');
    if (!parsed) return null;
    selector = parsed;
    layerParts = parts.slice(5);
  } else if (parts[3] === 'theme') {
    if (parts[5] === 'variants') {
      const parsed = parseComponentSelector(parts[6] ?? '');
      if (!parsed) return null;
      selector = parsed;
      layerParts = parts.slice(7);
    } else if (parts[5] === 'base') layerParts = parts.slice(6);
    else return null;
  } else return null;
  const selected = componentSelectorSegments(selector, component, contract?.components.stateSchema);
  return [
    ...prefix,
    'variants',
    ...(selected.dimensions.length ? selected.dimensions : ['base']),
    ...(selected.states.length ? ['states', ...selected.states] : ['layers']),
    ...layerParts,
  ].join('/');
};
