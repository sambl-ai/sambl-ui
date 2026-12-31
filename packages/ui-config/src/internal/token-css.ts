import {
  componentStyleDefinition,
  getTokenAtPath,
  type TokenContractV1,
  type TokenLeaf,
  type TokenModesValue,
} from '@sambl/token-contract';
import { isRecord } from './json';
import { finalTokenType } from './token-type';

export const rawTokenValueAt = (
  contract: TokenContractV1,
  token: TokenLeaf,
  context: Record<string, string>,
): unknown => {
  let raw: unknown = token.value;
  while (isRecord(raw) && typeof raw.collection === 'string' && isRecord(raw.values)) {
    const modes = raw as TokenModesValue;
    const mode = context[modes.collection] ?? contract.modeCollections[modes.collection]?.modes[0];
    raw = mode ? modes.values[mode] : undefined;
  }
  return raw;
};

const cssCategoryByProperty: Record<string, string> = {
  'font-family': 'fonts',
  'font-size': 'fontSizes',
  'font-weight': 'fontWeights',
  'line-height': 'lineHeights',
  'letter-spacing': 'letterSpacings',
  opacity: 'opacity',
  'col-number': 'gridColumns',
  'corner-radius': 'radii',
  'border-radius': 'radii',
  'border-radius-top': 'radii',
  'border-radius-bottom': 'radii',
  'border-top-left-radius': 'radii',
  'border-top-right-radius': 'radii',
  'border-width': 'borderWidths',
  'outline-width': 'borderWidths',
  gap: 'spacing',
  padding: 'spacing',
  'padding-block': 'spacing',
  'padding-block-start': 'spacing',
  'padding-block-end': 'spacing',
  'padding-inline': 'spacing',
  'padding-inline-start': 'spacing',
  'padding-inline-end': 'spacing',
};

const numberCategory = (parts: string[]): string => {
  const property = parts.at(-1) ?? '';
  if (parts[0] === 'core') {
    const section = parts[1] ?? '';
    if (section === 'typography') return cssCategoryByProperty[parts[2] ?? ''] ?? 'sizes';
    const coreCategory: Record<string, string> = {
      opacity: 'opacity',
      radius: 'radii',
      stroke: 'borderWidths',
      space: 'spacing',
    };
    if (coreCategory[section]) return coreCategory[section];
  }
  return cssCategoryByProperty[property] ?? 'sizes';
};

/** The category is derived from the contract path, not a consuming CSS property. */
export const tokenCategory = (path: string, token: TokenLeaf): string | undefined => {
  const type = finalTokenType(token);
  const typeCategory: Record<string, string> = {
    color: 'colors',
    'box-shadow': 'shadows',
    transform: 'animations',
    timing: 'durations',
  };
  if (typeCategory[type]) return typeCategory[type];
  const parts = path.split('.');
  const property = parts.at(-1) ?? '';
  if (type === 'string') {
    if (property === 'font-family' || parts.includes('font-family')) return 'fonts';
    if (property === 'easing') return 'easings';
    if (property === 'font-style') return 'fontStyles';
    if (parts[0] === 'components' && componentStyleDefinition(property)?.types.includes('string'))
      return numberCategory(parts);
    return undefined;
  }
  if (type !== 'number') return undefined;
  return numberCategory(parts);
};

const referencePattern = /^\{([^{}]+)\}$/;
const expressionPattern = /^\{([^{}]+)\}\s*([+*/-])\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$/;

/** Match Panda's CSS custom-property escaping for full token paths (including selectors). */
export const tokenVariable = (path: string, category: string): string => {
  const name = `${category}-${path.replaceAll('.', '-')}`
    .replace(/[^a-zA-Z0-9_\u0081-\uffff-]/g, (character) => `\\${character}`)
    .replace(/[A-Z]/g, (character) => `-${character.toLowerCase()}`);
  return `var(--${name})`;
};

const uniformRawReference = (contract: TokenContractV1, raw: unknown): string | null => {
  if (typeof raw === 'string') return referencePattern.exec(raw)?.[1] ?? null;
  if (!isRecord(raw) || typeof raw.collection !== 'string' || !isRecord(raw.values)) return null;
  const modes = contract.modeCollections[raw.collection]?.modes;
  if (!modes?.length || Object.keys(raw.values).length !== modes.length) return null;
  let target: string | null = null;
  for (const mode of modes) {
    if (!Object.hasOwn(raw.values, mode)) return null;
    const candidate = uniformRawReference(contract, raw.values[mode]);
    if (!candidate || (target !== null && candidate !== target)) return null;
    target = candidate;
  }
  return target;
};

const compactComponentTokenPath = (contract: TokenContractV1, path: string): string => {
  if (!path.startsWith('components.')) return path;
  let current = path;
  const visited = new Set<string>();
  while (current.startsWith('components.')) {
    if (visited.has(current)) return path;
    visited.add(current);
    const token = getTokenAtPath(contract, current);
    const target = token && uniformRawReference(contract, token.value);
    if (!target || !getTokenAtPath(contract, target)) return current;
    current = target;
  }
  return current;
};

/** Reference a token by its canonical contract path from an authored recipe. */
export const contractTokenVariable = (
  contract: TokenContractV1,
  path: string,
): string | undefined => {
  const source = compactComponentTokenPath(contract, path);
  const token = getTokenAtPath(contract, source);
  const category = token && tokenCategory(source, token);
  return category ? tokenVariable(source, category) : undefined;
};

const referenceVariable = (contract: TokenContractV1, path: string): string | undefined => {
  return contractTokenVariable(contract, path);
};

const noUnitProperties = new Set([
  '--sambl-grid-columns',
  'opacity',
  'fontWeight',
  'zIndex',
  'flex',
  'order',
]);
const cssNumber = (value: number, property: string, type: string): string | number => {
  if (noUnitProperties.has(property)) return String(value);
  return `${value}${type === 'timing' ? 'ms' : 'px'}`;
};

const asReference = (
  contract: TokenContractV1,
  value: unknown,
  property: string,
): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const direct = referencePattern.exec(value);
  if (direct) return referenceVariable(contract, direct[1] ?? '');
  const expression = expressionPattern.exec(value);
  if (!expression) return undefined;
  const path = expression[1] ?? '';
  const variable = referenceVariable(contract, path);
  if (!variable) return undefined;
  const operator = expression[2];
  const operand = Number(expression[3]);
  if (!Number.isFinite(operand)) return undefined;
  const target = getTokenAtPath(contract, path);
  const unitless =
    noUnitProperties.has(property) ||
    (target && ['fontWeights', 'opacity'].includes(tokenCategory(path, target) ?? ''));
  const suffix = operator === '+' || operator === '-' ? (unitless ? '' : 'px') : '';
  return `calc(${variable} ${operator} ${operand}${suffix})`;
};

const cssColor = (
  contract: TokenContractV1,
  color: unknown,
  alpha: unknown,
): string | undefined => {
  const base =
    asReference(contract, color, 'color') ?? (typeof color === 'string' ? color : undefined);
  if (!base) return undefined;
  if (alpha === 1) return base;
  const alphaValue =
    asReference(contract, alpha, 'opacity') ?? (typeof alpha === 'number' ? alpha : undefined);
  if (alphaValue === undefined) return undefined;
  const percent =
    typeof alphaValue === 'number' ? `${alphaValue * 100}%` : `calc(${alphaValue} * 100%)`;
  return `color-mix(in srgb, ${base} ${percent}, transparent)`;
};

export const cssTokenValue = (
  contract: TokenContractV1,
  value: unknown,
  property: string,
  type: string,
): string | number | undefined => {
  const reference = asReference(contract, value, property);
  if (reference) return reference;
  if (typeof value === 'number') return cssNumber(value, property, type);
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return undefined;
  if ('color' in value && 'alpha' in value) return cssColor(contract, value.color, value.alpha);
  if (type === 'box-shadow') {
    const length = (part: unknown): string =>
      String(cssTokenValue(contract, part ?? 0, 'width', 'number') ?? '0px');
    const color = cssTokenValue(contract, value.color ?? 'transparent', 'color', 'color');
    if (!color) return undefined;
    return `${value.inset ? 'inset ' : ''}${length(value['offset-x'])} ${length(value['offset-y'])} ${length(value['blur-radius'])} ${length(value['spread-radius'])} ${color}`;
  }
  if (type === 'transform') {
    return Object.entries(value)
      .map(([key, part]) => {
        const name =
          {
            'skew-x': 'skewX',
            'skew-y': 'skewY',
            'translate-x': 'translateX',
            'translate-y': 'translateY',
          }[key] ?? key;
        const parameter =
          asReference(contract, part, name) ??
          (typeof part === 'number' && name !== 'scale'
            ? `${part}${name.startsWith('translate') ? 'px' : 'deg'}`
            : part);
        return `${name}(${parameter})`;
      })
      .join(' ');
  }
  return undefined;
};
