import type { TokenContractV1, TokenLeaf } from '../contracts';
import { isRecord } from '../internal/json';
import { isTokenLeaf, isTokenReferenceValue } from '../internal/tokens';
import { isValidColorLiteral } from '../validation';

const reserved = new Set(['__proto__', 'prototype', 'constructor']);
const tokenTypes = new Set([
  'boolean',
  'box-shadow',
  'color',
  'modes',
  'number',
  'string',
  'timing',
  'transform',
]);

/** Check before JSON cloning so unsupported values cannot silently disappear or become null. */
export function isProjectJson(value: unknown): boolean {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value))
    return Object.keys(value).length === value.length && value.every(isProjectJson);
  if (!isRecord(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Object.keys(value).every((key) => !reserved.has(key) && isProjectJson(value[key]));
}

function isScale(value: unknown) {
  return isRecord(value) && Object.values(value).every(isTokenLeaf);
}

function isCore(core: Record<string, unknown>) {
  if (!isRecord(core.palette) || !Object.values(core.palette).every(isScale)) return false;
  for (const [key, section] of Object.entries(core)) {
    if (key === 'palette') continue;
    if (key === 'custom' || key === 'typography') {
      if (
        !isRecord(section) ||
        !Object.values(section).every((v) => isScale(v) || (key === 'typography' && isTokenLeaf(v)))
      )
        return false;
    } else if (!isScale(section)) return false;
  }
  return true;
}

function components(value: unknown, shared: boolean) {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (component) =>
        isRecord(component) &&
        isRecord(component.layers) &&
        isRecord(component.size) &&
        ((shared && component.theme === undefined) || isRecord(component.theme)),
    )
  );
}

function isCollection(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.modes)) return false;
  const modes: unknown[] = value.modes;
  return (
    modes.length > 0 &&
    modes.length === new Set(modes).size &&
    modes.every((mode) => typeof mode === 'string' && mode.trim() && !reserved.has(mode))
  );
}

/** Shape checks at the JSON boundary. Contract semantics belong to validateTokenContract. */
export function isProjectContract(value: unknown): value is TokenContractV1 {
  return (
    isRecord(value) &&
    !isTokenLeaf(value) &&
    value.schemaVersion === 1 &&
    isRecord(value.core) &&
    isCore(value.core) &&
    isRecord(value.semantic) &&
    isRecord(value.modeCollections) &&
    Object.values(value.modeCollections).every(isCollection) &&
    isRecord(value.components) &&
    components(value.components.items, false) &&
    (value.components.shared === undefined || components(value.components.shared, true))
  );
}

function effectProperty(type: 'box-shadow' | 'transform', key: string, value: unknown) {
  const ref = isTokenReferenceValue(value);
  if (type === 'transform') {
    if (key === 'scale') return ref || typeof value === 'number';
    if (['rotate', 'skew-x', 'skew-y'].includes(key))
      return (
        ref || (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(deg|rad|turn)$/.test(value))
      );
    if (key !== 'translate-x' && key !== 'translate-y') return false;
  } else {
    if (key === 'inset') return ref || typeof value === 'boolean';
    if (key === 'color') return ref || (typeof value === 'string' && isValidColorLiteral(value));
    if (!['blur-radius', 'spread-radius', 'offset-x', 'offset-y'].includes(key)) return false;
  }
  return (
    ref ||
    (typeof value === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(px|rem|em|%|vh|vw)$/.test(value))
  );
}

export function projectToken(contract: TokenContractV1, path: readonly string[]) {
  if (
    !Array.isArray(path) ||
    !path.length ||
    path.some((key) => typeof key !== 'string' || !key.trim() || reserved.has(key))
  )
    return;
  const [root, group, , branch] = path;
  const editable =
    root === 'core' ||
    (root === 'semantic' && group !== 'styles') ||
    (root === 'components' &&
      (group === 'items' || group === 'shared') &&
      ['size', 'theme', 'states'].includes(branch));
  if (!editable) return;
  let current: unknown = contract;
  for (const key of path) {
    if (!isRecord(current) || isTokenLeaf(current) || !Object.hasOwn(current, key)) return;
    current = current[key];
  }
  return isTokenLeaf(current) && tokenTypes.has(current.type) ? current : undefined;
}

/** A mode tree is replaceable as a value, but its declarations are structural. */
export function sameTokenShape(type: TokenLeaf['type'], before: unknown, after: unknown): boolean {
  if (!tokenTypes.has(type)) return false;
  if (type === 'modes') {
    if (
      !isRecord(before) ||
      !isRecord(after) ||
      !isRecord(before.values) ||
      !isRecord(after.values) ||
      typeof after.collection !== 'string' ||
      typeof after.valueType !== 'string' ||
      before.collection !== after.collection ||
      before.valueType !== after.valueType ||
      Object.keys(after).length !== 3
    )
      return false;
    const values = after.values;
    return (
      Object.keys(before.values).length === Object.keys(values).length &&
      Object.entries(before.values).every(
        ([key, value]) =>
          Object.hasOwn(values, key) &&
          sameTokenShape(before.valueType as TokenLeaf['type'], value, values[key]),
      )
    );
  }
  if (type === 'color' && isRecord(after))
    return (
      Object.keys(after).length === 2 &&
      typeof after.color === 'string' &&
      (typeof after.alpha === 'number' || isTokenReferenceValue(after.alpha))
    );
  if (type === 'transform' || type === 'box-shadow') {
    return (
      isTokenReferenceValue(after) ||
      (isRecord(after) &&
        Object.entries(after).every(([key, value]) => effectProperty(type, key, value)))
    );
  }
  return !isRecord(after) && !Array.isArray(after) && after !== null;
}
