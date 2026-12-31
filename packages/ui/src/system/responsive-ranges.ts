import type { SamblSystem } from './system.types';

type Bound = { key: string; value: number; unit: string; minimum: boolean };
type Range = { query: string; active: string[] };
export type ResponsiveRange = Range & { selector?: string };

const boundPattern = /^@media\s*\((min|max)-width:\s*([\d.]+)(px|rem|em)\)$/;

function unitRanges(bounds: Bound[]): Range[] {
  const points = [...new Set(bounds.map(({ value }) => value))].sort((a, b) => a - b);
  const unit = bounds[0]?.unit;
  const result: Range[] = [];
  const add = (query: string, sample: number) =>
    result.push({
      query,
      active: bounds
        .filter((bound) => (bound.minimum ? sample >= bound.value : sample <= bound.value))
        .map(({ key }) => key),
    });
  for (const [index, point] of points.entries()) {
    const previous = points[index - 1];
    add(
      previous === undefined
        ? `(width < ${point}${unit})`
        : `(width > ${previous}${unit}) and (width < ${point}${unit})`,
      previous === undefined ? point - 1 : (previous + point) / 2,
    );
    add(`(width: ${point}${unit})`, point);
  }
  const last = points.at(-1);
  if (last !== undefined) add(`(width > ${last}${unit})`, last + 1);
  return result;
}

/** Exact disjoint viewport ranges, including fractional gaps and mixed units across collections. */
export function responsiveRanges(
  keys: string[],
  conditions: SamblSystem['conditions'],
): ResponsiveRange[] {
  const scopes = new Map<string, Bound[]>();
  for (const key of keys) {
    if (!conditions?.[key]?.length) throw new Error(`Unknown responsive recipe condition: ${key}`);
    for (const condition of conditions?.[key] ?? []) {
      const match = boundPattern.exec(condition.query);
      if (!match)
        throw new Error(
          `Responsive recipes require a contract width condition: ${key} (${condition.query})`,
        );
      const scope = condition.selector ?? '&';
      const bounds = scopes.get(scope) ?? [];
      bounds.push({
        key,
        minimum: match[1] === 'min',
        value: Number(match[2]),
        unit: match[3] ?? 'px',
      });
      scopes.set(scope, bounds);
    }
  }
  const common = scopes.get('&') ?? [];
  const scoped = [...scopes].filter(([selector]) => selector !== '&');
  const fallbackSelector = scoped.length
    ? `&:not(:is(${scoped.map(([selector]) => selector).join(', ')}))`
    : '&';
  const groups: Array<[string, Bound[]]> = [
    [fallbackSelector, common],
    ...scoped.map(([selector, bounds]): [string, Bound[]] => [selector, [...common, ...bounds]]),
  ];
  return groups.flatMap(([selector, bounds]) => {
    if (!bounds.length) return [{ query: '@media all', selector, active: [] }];
    const units = [...new Set(bounds.map(({ unit }) => unit))];
    let ranges: Range[] = [{ query: '', active: [] }];
    for (const unit of units) {
      const group = unitRanges(bounds.filter((bound) => bound.unit === unit));
      ranges = ranges.flatMap((parent) =>
        group.map((child) => ({
          query: [parent.query, child.query].filter(Boolean).join(' and '),
          active: [...parent.active, ...child.active],
        })),
      );
    }
    const order = [...bounds]
      .sort((left, right) => {
        if (left.minimum !== right.minimum) return Number(left.minimum) - Number(right.minimum);
        return left.minimum ? left.value - right.value : right.value - left.value;
      })
      .map(({ key }) => key);
    return ranges.map((range) => ({
      ...range,
      query: `@media ${range.query}`,
      selector,
      active: order.filter((key) => range.active.includes(key)),
    }));
  });
}
