import type { TokenComponentSelection, TokenComponentValue } from '../contracts';
import { parseComponentSelector } from '../internal/component-selectors';

type Axes = Record<string, string>;
type Column = [string, string[]];
type Selection = { axes: Axes; selection: TokenComponentSelection };
const MAX_VARIANTS = 2048;

function dimensions(definition: TokenComponentValue): Column[] {
  const dimensions = definition.dimensions ?? {};
  const ordered = new Set([
    ...(definition.dimensionOrder ?? []),
    ...Object.keys(dimensions).sort(),
  ]);
  return Array.from(ordered, (key) => [key, [...(dimensions[key] ?? [])]]);
}

function stateColumns(recipe: string, definition: TokenComponentValue): Column[] {
  const used = new Map<string, Set<string>>();
  for (const rule of Object.keys(definition.states ?? {}).sort()) {
    const conditions = parseComponentSelector(rule);
    if (!conditions) throw new Error(`Invalid component selector ${rule}`);
    for (const [key, value] of conditions) {
      if (Object.hasOwn(definition.dimensions ?? {}, key)) continue;
      // Focus rings are overlay layers, not replacements for the interaction state.
      if (key === 'interaction' && value === 'focus' && definition.layers?.['focus-ring']) continue;
      const values = used.get(key) ?? new Set<string>();
      values.add(value);
      used.set(key, values);
    }
  }
  if (recipe === 'button' || recipe === 'flex-button') used.get('interaction')?.add('loading');
  const defaults = [
    'valid',
    'unchecked',
    'unselected',
    'off',
    'hover',
    'pressed',
    'loading',
    'disabled',
  ];
  const rank = (value: string) =>
    defaults.indexOf(value) === -1 ? defaults.length : defaults.indexOf(value);
  return [...used]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([group, values]) => {
      const ordered = [...values].sort((a, b) => rank(a) - rank(b));
      return [group, group === 'interaction' ? ['default', ...ordered] : ordered];
    });
}

function expand(columns: Column[]) {
  let rows: Axes[] = [{}];
  for (const [axis, values] of columns) {
    if (values.length * rows.length > MAX_VARIANTS)
      throw new Error(`Figma variant limit exceeded for ${axis}`);
    rows = rows.flatMap((row) => values.map((value) => ({ ...row, [axis]: value })));
  }
  return rows;
}
export function selections(recipe: string, definition: TokenComponentValue): Selection[] {
  const sizes = Object.keys(definition.size)
    .filter((x) => x !== 'base')
    .sort((a, b) => Number(a) - Number(b));
  const dims = dimensions(definition);
  const states = stateColumns(recipe, definition);
  if (['input', 'inline-input', 'textarea'].includes(recipe))
    states.push(['fill', ['unfilled', 'filled']]);
  const columns: Column[] = sizes.length
    ? [['size', sizes], ...dims, ...states]
    : [...dims, ...states];
  const pick = (axes: Axes, keys: Column[]) =>
    Object.fromEntries(
      keys.flatMap(([key]) => {
        const value = axes[key];
        return value === undefined ? [] : [[key, value]];
      }),
    );
  return expand(columns).map((axes) => {
    const selectedStates = pick(axes, states);
    if (['input', 'inline-input', 'textarea'].includes(recipe)) delete selectedStates.fill;
    if (axes.interaction === 'default' || axes.interaction === 'loading')
      delete selectedStates.interaction;
    return {
      axes,
      selection: { size: axes.size, dimensions: pick(axes, dims), states: selectedStates },
    };
  });
}
