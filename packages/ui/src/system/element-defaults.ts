import { cssProperties } from '../generated/css-properties';

const boxSides = new Map<string, readonly string[]>([
  ['boxSize', ['width', 'height']],
  ['minBoxSize', ['minWidth', 'minHeight']],
  ['maxBoxSize', ['maxWidth', 'maxHeight']],
]);
const boxKeys = [...boxSides.keys()];

export function hasBoxSize(props: object) {
  return boxKeys.some((key) => Object.hasOwn(props, key));
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function normalizeStyles(props: Record<string, unknown>, conditions: readonly string[]) {
  const result = { ...props };
  for (const condition of conditions) {
    const group = props[condition];
    if (!isRecord(group)) continue;
    const remaining = { ...group };
    for (const [property, value] of Object.entries(group)) {
      if (!cssProperties.has(property) && !boxSides.has(property)) continue;
      const previous = result[property];
      result[property] = {
        ...(isRecord(previous) ? previous : previous === undefined ? {} : { base: previous }),
        [condition]: value,
      };
      delete remaining[property];
    }
    if (Object.keys(remaining).length) result[condition] = remaining;
    else delete result[condition];
  }
  return result;
}

function dimension(value: unknown, explicit: unknown) {
  if (explicit === undefined) return value;
  if (value === undefined || (!isRecord(value) && !isRecord(explicit))) return explicit;
  return {
    ...(isRecord(value) ? value : { base: value }),
    ...(isRecord(explicit) ? explicit : { base: explicit }),
  };
}

/** Expand within one layer, retaining the order of explicitly supplied CSS properties. */
export function expandBoxSize(props: Record<string, unknown>, conditions: readonly string[]) {
  const normalized = normalizeStyles(props, conditions);
  if (!hasBoxSize(normalized)) return normalized;
  for (const [key, sides] of boxSides) {
    if (!Object.hasOwn(normalized, key)) continue;
    for (const side of sides) {
      if (Object.hasOwn(normalized, side))
        normalized[side] = dimension(normalized[key], normalized[side]);
    }
  }
  const result: Record<string, unknown> = {};
  for (const [property, value] of Object.entries(normalized)) {
    const sides = boxSides.get(property);
    if (!sides) result[property] = value;
    else if (value !== undefined) {
      for (const side of sides) {
        if (!Object.hasOwn(normalized, side)) result[side] = value;
      }
    }
  }
  return result;
}

/** Later layers replace each supplied value, while partial media maps retain earlier defaults. */
export function mergeElementDefaults(
  layers: readonly Record<string, unknown>[],
  conditions: readonly string[],
) {
  const result: Record<string, unknown> = {};
  for (const layer of layers) {
    for (const [property, value] of Object.entries(expandBoxSize(layer, conditions))) {
      const fallback = result[property];
      // Preserve layer priority even when a later longhand overrides an earlier shorthand.
      delete result[property];
      result[property] =
        fallback !== undefined && isRecord(value)
          ? { ...(isRecord(fallback) ? fallback : { base: fallback }), ...value }
          : value;
    }
  }
  return result;
}

/** CSS was normalized above; pass remaining recipe axes to the wrapped component. */
export function remainingElementConditions(
  props: Record<string, unknown>,
  conditions: readonly string[],
) {
  return Object.fromEntries(
    conditions.flatMap((condition) => {
      const group = props[condition];
      if (!isRecord(group)) return [];
      const entries = Object.entries(group).filter(([key]) => key !== 'preset');
      return entries.length ? [[condition, Object.fromEntries(entries)]] : [];
    }),
  );
}
