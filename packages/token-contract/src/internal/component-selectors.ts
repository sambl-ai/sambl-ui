import type { TokenComponentRuleMetadata, TokenStateSchema } from '../contracts';

export type ComponentSelector = ReadonlyMap<string, string>;
const segmentPattern = /^[a-zA-Z0-9_-]+$/;
export const isComponentSelectorSegment = (segment: string): boolean =>
  segmentPattern.test(segment);

export const parseComponentSelector = (selector: string): Map<string, string> | null => {
  const result = new Map<string, string>();
  for (const pair of selector.split('|')) {
    const parts = pair.split('=');
    const [group, value] = parts;
    if (
      parts.length !== 2 ||
      !group ||
      !value ||
      !segmentPattern.test(group) ||
      !segmentPattern.test(value) ||
      result.has(group)
    )
      return null;
    result.set(group, value);
  }
  return result;
};

export const canonicalComponentSelector = (selector: ComponentSelector): string =>
  [...selector]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([group, value]) => `${group}=${value}`)
    .join('|');

export const componentSelectorSegments = (
  selector: ComponentSelector,
  component: TokenComponentRuleMetadata,
  stateSchema: TokenStateSchema | undefined,
): { dimensions: string[]; states: string[] } => {
  const order = Array.isArray(component.dimensionOrder) ? component.dimensionOrder : [];
  const dimensions = order.flatMap((group) => {
    const value = selector.get(group);
    return value === undefined ? [] : [group, value];
  });
  const states = [...selector]
    .filter(([group]) => !Object.hasOwn(component.dimensions ?? {}, group))
    .sort(
      ([left], [right]) =>
        (stateSchema?.groups[left]?.priority ?? 0) - (stateSchema?.groups[right]?.priority ?? 0) ||
        left.localeCompare(right),
    )
    .flat();
  return { dimensions, states };
};

export const componentSelectorsOverlap = (
  left: ComponentSelector,
  right: ComponentSelector,
): boolean => {
  for (const [group, value] of left) {
    if (right.has(group) && right.get(group) !== value) return false;
  }
  return true;
};

export const canonicalizeComponentSelector = (
  selector: string,
  component: TokenComponentRuleMetadata,
  stateSchema?: TokenStateSchema,
): string | null => {
  const parsed = parseComponentSelector(selector);
  if (!parsed) return null;
  const segments = componentSelectorSegments(parsed, component, stateSchema);
  const pairs = [...segments.dimensions, ...segments.states];
  if (pairs.length !== parsed.size * 2) return null;
  const canonical: string[] = [];
  for (let index = 0; index < pairs.length; index += 2)
    canonical.push(`${pairs[index]}=${pairs[index + 1]}`);
  return canonical.join('|');
};
