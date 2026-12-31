import { cssProperties } from '../generated/css-properties';
import { expandBoxSize, hasBoxSize } from './element-defaults';
import type { SamblSystem } from './system.types';

const unitless =
  /^(animationIterationCount|aspectRatio|borderImageSlice|columnCount|fillOpacity|flex|flexGrow|flexShrink|fontWeight|gridArea|gridColumn|gridColumnEnd|gridColumnStart|gridRow|gridRowEnd|gridRowStart|lineHeight|opacity|order|orphans|scale|stopOpacity|strokeMiterlimit|strokeOpacity|tabSize|widows|zIndex|zoom)$/;
const cssName = (name: string): string =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/^ms-/, '-ms-');

export const styleCategory = (property: string): string | undefined => {
  if (
    /^(margin|padding|scrollMargin|scrollPadding|inset)/.test(property) ||
    /^(gap|rowGap|columnGap|top|right|bottom|left)$/.test(property)
  )
    return 'spacing';
  if (
    /^(width|height|boxSize|minBoxSize|maxBoxSize|minWidth|maxWidth|minHeight|maxHeight|blockSize|inlineSize|minBlockSize|maxBlockSize|minInlineSize|maxInlineSize|flexBasis)$/.test(
      property,
    )
  )
    return 'sizes';
  if (/Color$/.test(property) || /^(color|fill|stroke|background)$/.test(property)) return 'colors';
  if (/Radius$/.test(property)) return 'radii';
  if (/^(border|outline).*Width$/.test(property) || property === 'strokeWidth')
    return 'borderWidths';
  const categories: Record<string, string> = {
    fontFamily: 'fonts',
    fontSize: 'fontSizes',
    fontWeight: 'fontWeights',
    lineHeight: 'lineHeights',
    letterSpacing: 'letterSpacings',
    boxShadow: 'shadows',
    textShadow: 'shadows',
    opacity: 'opacity',
  };
  return categories[property] ?? (/Duration$|Delay$/.test(property) ? 'durations' : undefined);
};

const cssValue = (property: string, value: unknown, system: SamblSystem): string | undefined => {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const category = styleCategory(property);
  const key = String(value).replace(/^\{(.+)\}$/, '$1');
  const token =
    category && typeof value === 'string' ? system.styleTokens?.[category]?.[key] : undefined;
  if (token) return token;
  if (typeof value === 'number')
    return `${value}${value === 0 || unitless.test(property) ? '' : 'px'}`;
  // A declaration cannot escape into a second declaration or rule.
  return /[{};<>]/.test(value) ? undefined : value;
};

const hash = (value: string): string => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++)
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return (result >>> 0).toString(36);
};

function groupedStyles(value: unknown): [string, unknown][] {
  return value && typeof value === 'object'
    ? Object.entries(value).filter(([key]) => cssProperties.has(key))
    : [];
}

/** Pure CSS serialization: no DOM access, registry mutations or import-time injection. */
export const splitStyleProps = (props: Record<string, unknown>, system: SamblSystem) => {
  const needsExpansion =
    hasBoxSize(props) ||
    Object.entries(props).some(
      ([property, value]) =>
        system.conditions?.[property] &&
        value !== null &&
        typeof value === 'object' &&
        hasBoxSize(value),
    );
  const styles = needsExpansion
    ? expandBoxSize(props, Object.keys(system.conditions ?? {}))
    : props;
  const native: Record<string, unknown> = {};
  const tokenCategories = new Set<string>();
  const rules: Record<string, string[]> = { base: [] };
  const add = (property: string, condition: string, item: unknown) => {
    const compiled = cssValue(property, item, system);
    if (compiled === undefined) return;
    const category = styleCategory(property);
    if (category && compiled.startsWith('var(--')) tokenCategories.add(category);
    rules[condition] ??= [];
    rules[condition].push(`${cssName(property)}:${compiled}`);
  };
  for (const [property, value] of Object.entries(styles)) {
    if (system.conditions?.[property]) {
      for (const [key, item] of groupedStyles(value)) add(key, property, item);
      continue;
    }
    if (!cssProperties.has(property)) {
      native[property] = value;
      continue;
    }
    const values = value && typeof value === 'object' ? Object.entries(value) : [['base', value]];
    for (const [condition, item] of values) {
      if (
        typeof condition !== 'string' ||
        (condition !== 'base' && !system.conditions?.[condition])
      )
        continue;
      add(property, condition, item);
    }
  }
  if (!Object.values(rules).some((values) => values.length))
    return { native, className: undefined, css: '', tokenCategories: [] };
  const usedConditions = Object.fromEntries(
    Object.keys(rules)
      .filter((name) => name !== 'base')
      .map((name) => [name, system.conditions?.[name]]),
  );
  const signature = JSON.stringify([rules, usedConditions]);
  const className = `sambl-style-${hash(signature)}`;
  const selector = `.${className}`;
  const base = rules.base?.length ? `${selector}{${rules.base.join(';')}}` : '';
  // Follow contract order, not object key order, for the responsive cascade.
  const responsive = Object.entries(system.conditions ?? {})
    .flatMap(([name, conditions]) =>
      !rules[name]?.length
        ? []
        : conditions.map((condition) => ({ ...condition, declarations: rules[name]?.join(';') })),
    )
    .sort((a, b) => {
      const bound = (query: string) =>
        Number(query.match(/([\d.]+)(px|em|rem)/)?.[1] ?? 0) * (/rem|em/.test(query) ? 16 : 1);
      const platformOrder =
        Number(a.selector?.includes('data-platform="') ?? false) -
        Number(b.selector?.includes('data-platform="') ?? false);
      if (platformOrder) return platformOrder;
      const kind = Number(!a.query.includes('max-width')) - Number(!b.query.includes('max-width'));
      if (kind) return kind;
      return /max-width/.test(a.query)
        ? bound(b.query) - bound(a.query)
        : bound(a.query) - bound(b.query);
    })
    .map(({ query, selector: scope, declarations }) => {
      const target = scope ? scope.replaceAll('&', selector) : selector;
      return `${query}{${target}{${declarations}}}`;
    })
    .join('');
  const css = base + responsive;
  return {
    native,
    className: css ? className : undefined,
    css,
    tokenCategories: [...tokenCategories].sort(),
  };
};
