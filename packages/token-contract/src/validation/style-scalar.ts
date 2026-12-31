import { componentStyleDefinition } from '../component-styles';
import type { TokenContractV1 } from '../contracts';
import { isRecord } from '../internal/json';
import {
  applyTokenNumberExpression,
  extractReferencePath,
  getTokenAtPath,
  parseTokenNumberExpression,
} from '../internal/tokens';

const length =
  /^([+-]?(?:\d*\.)?\d+)(px|rem|em|ch|ex|lh|rlh|cap|ic|[sld]?v[wh]|vmin|vmax|vi|vb|cq[whib]|cqmin|cqmax|pt|pc|in|cm|mm|q|%)?$/i;
const dimensions = /^(?:(?:min|max|default)-)?(?:size|width|height)$/;
const signed = /^(margin-|inset|letter-spacing)/;
const percentages = /^(?:border-width|outline-width|letter-spacing)$/;
function keyword(property: string, value: string) {
  if (dimensions.test(property)) {
    if (value === 'auto') return property !== 'max-width';
    return (
      /^(?:min-content|max-content|fit-content|stretch)$/.test(value) ||
      (property === 'max-width' && value === 'none')
    );
  }
  if (property === 'font-size')
    return /^(?:smaller|larger|medium|(?:xx?-)?(?:small|large))$/.test(value);
  if (property === 'border-width' || property === 'outline-width')
    return /^(?:thin|medium|thick)$/.test(value);
  return value === 'normal'
    ? ['gap', 'letter-spacing', 'line-height'].includes(property)
    : value === 'auto' && /^(?:inset|margin-)/.test(property);
}
function simple(property: string, value: string, math = false) {
  const match = length.exec(value);
  if (!match) return false;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || (!math && amount < 0 && !signed.test(property))) return false;
  if (match[2] === '%') return !percentages.test(property);
  return Boolean(match[2]) || amount === 0 || property === 'line-height' || math;
}

function arity(name: string, count: number) {
  return name === 'clamp' ? count === 3 : name === 'min' || name === 'max' || count === 1;
}
// Parse only numeric CSS math. Track units through products before comparing sums.
type Dimension = 'length' | 'scalar';
function combine(left: Dimension, right: Dimension, operator: string): Dimension | null {
  if (operator === '*')
    return left === right && left === 'length' ? null : left === 'length' ? left : right;
  if (operator === '/') return right === 'length' ? null : left;
  return left === right ? left : null;
}
function calculation(property: string, value: string, depth = 0): Dimension | null {
  if (depth > 12) return null;
  if (simple(property, value, true)) return /[a-z%]$/i.test(value) ? 'length' : 'scalar';
  const call = /^(calc|min|max|clamp|fit-content)?\((.*)\)$/.exec(value);
  if (!call || (!depth && !call[1]) || (call[1] === 'fit-content' && !dimensions.test(property)))
    return null;
  const args = splitMath(call[2], ',');
  if (!args || !arity(call[1], (args.length + 1) / 2)) return null;
  return evaluate(property, args, depth, 0);
}
function splitMath(input: string, ops: string): string[] | null {
  const parts: string[] = [];
  let start = 0;
  let nesting = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') nesting++;
    if (ch === ')') nesting--;
    if (nesting < 0) return null;
    if (nesting || !ops.includes(ch)) continue;
    const term = input.slice(start, i).trim();
    if ('+-'.includes(ch) && (!term || /[*/]$/.test(term))) continue;
    if ('+-'.includes(ch) && (input[i - 1] !== ' ' || input[i + 1] !== ' ')) return null;
    parts.push(term, ch);
    start = i + 1;
  }
  return nesting ? null : [...parts, input.slice(start).trim()];
}
function evaluate(
  property: string,
  parts: string[],
  depth: number,
  level: number,
): Dimension | null {
  let result: Dimension | null = null;
  for (let i = 0; i < parts.length; i += 2) {
    const part = parts[i];
    const terms = level < 2 ? splitMath(part, level === 0 ? '+-' : '*/') : null;
    const dimension =
      level === 2
        ? calculation(property, part, depth + 1)
        : terms && evaluate(property, terms, depth, level + 1);
    if (!dimension) return null;
    result = result ? combine(result, dimension, parts[i - 1]) : dimension;
    if (!result) return null;
  }
  return result;
}
function cssString(property: string, value: string): boolean {
  if (!value || value.length > 512 || /[;{}<>\\]|\/\*|url\s*\(/i.test(value)) return false;
  if (['inherit', 'initial', 'unset', 'revert', 'revert-layer'].includes(value)) return true;
  if (property === 'font-weight')
    return (
      /^(normal|bold|bolder|lighter)$/.test(value) ||
      (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1000)
    );

  if (keyword(property, value) || simple(property, value)) return true;
  if (value.includes('(')) {
    const kind = calculation(property, value);
    return kind === 'length' || (kind === 'scalar' && property === 'line-height');
  }
  const limit =
    property === 'padding' ||
    property === 'inset' ||
    property === 'border-radius' ||
    property === 'border-width'
      ? 4
      : /^(?:gap|(?:padding|margin)-(?:block|inline))$/.test(property)
        ? 2
        : 1;
  const parts = value.split(/\s+/);
  return (
    parts.length <= limit &&
    parts.every((part) => simple(property, part) || keyword(property, part))
  );
}

export function acceptsComponentScalar(
  contract: TokenContractV1,
  property: string,
  value: unknown,
  layer?: string,
  numeric = false,
): boolean {
  const definition = componentStyleDefinition(property, layer);
  const cssProperty = layer === 'focus-ring' && property === 'padding' ? 'inset' : property;
  if (!definition?.types.includes('string') || !definition.types.includes('number')) return true;
  const inRange = (n: number) =>
    Number.isFinite(n) &&
    (property === 'font-weight' ? n >= 1 && n <= 1000 : n >= 0 || signed.test(cssProperty));
  function check(
    raw: unknown,
    accept: (n: number) => boolean,
    modes: Readonly<Record<string, string>>,
    visited: ReadonlySet<string>,
  ): boolean {
    if (typeof raw === 'number') return accept(raw);
    if (isRecord(raw) && isRecord(raw.values) && typeof raw.collection === 'string') {
      const collection = raw.collection;
      const active = modes[collection];
      if (active) return check(raw.values[active], accept, modes, visited);
      return Object.entries(raw.values).every(([mode, branch]) =>
        check(branch, accept, { ...modes, [collection]: mode }, visited),
      );
    }
    const expr = numeric ? parseTokenNumberExpression(raw) : null;
    const ref = expr?.referencePath ?? extractReferencePath(raw);
    if (!ref) return !numeric && typeof raw === 'string' && cssString(cssProperty, raw.trim());
    const token = getTokenAtPath(contract, ref);
    if (!token || visited.has(ref)) return false;
    const next = expr ? (n: number) => accept(applyTokenNumberExpression(n, expr)) : accept;
    return check(token.value, next, modes, new Set(visited).add(ref));
  }
  return check(value, inRange, {}, new Set());
}
