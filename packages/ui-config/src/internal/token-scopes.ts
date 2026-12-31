import { splitSelectors } from './css-selectors';

export const combinedScope = (selectors: string[]): string => {
  if (selectors.length === 0) return ':where(:root, :host)';
  if (selectors.length === 1) return selectors[0] ?? ':where(:root, :host)';
  const matches = new Set<string>();
  const add = (ordered: string[], remaining: string[]): void => {
    if (remaining.length > 0) {
      for (const [index, selector] of remaining.entries()) {
        if (selector)
          add(
            [...ordered, selector],
            remaining.filter((_, position) => position !== index),
          );
      }
      return;
    }
    for (let gaps = 0; gaps < 2 ** (ordered.length - 1); gaps += 1) {
      const scoped = ordered.reduce(
        (current, selector, index) =>
          index === 0 ? selector : `${current}${gaps & (1 << (index - 1)) ? ' ' : ''}${selector}`,
        '',
      );
      matches.add(scoped);
    }
  };
  add([], selectors);
  return `:is(${[...matches].join(', ')})`;
};

/** An alias must be evaluated again at mode boundaries, but not at their Cartesian product. */
export const uniformTokenScope = (
  collections: string[],
  modeSelectors: Record<string, Record<string, string>>,
  value: string | number,
): string | undefined => {
  const scopes = new Set([':where(:root, :host)']);
  if (typeof value !== 'string' || !value.includes('var(')) return [...scopes].join(', ');
  for (const collection of collections) {
    for (const selector of Object.values(modeSelectors[collection] ?? {})) {
      if (selector.startsWith('@media')) continue;
      const scope = selector.match(/^(.*?)\s*&$/)?.[1]?.trim();
      // Preserve the existing diagnostic path for unsupported authored selectors.
      if (!scope) return undefined;
      scopes.add(scope);
    }
  }
  return [...scopes].join(', ');
};

/** Leave authored media queries for other collections active under every platform. */
export const scopeMediaFallback = (
  css: Record<string, unknown>,
  mediaVariables: Set<string>,
  fallback: string,
): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  for (const [selector, value] of Object.entries(css)) {
    if (selector.startsWith('@')) {
      result[selector] = scopeMediaFallback(
        value as Record<string, unknown>,
        mediaVariables,
        fallback,
      );
      continue;
    }
    const entries = Object.entries(value as Record<string, unknown>);
    const media = entries.filter(([variable]) => mediaVariables.has(variable));
    const other = entries.filter(([variable]) => !mediaVariables.has(variable));
    if (other.length) result[selector] = Object.fromEntries(other);
    if (media.length)
      result[
        splitSelectors(selector)
          .map((part) => `${part}${fallback}`)
          .join(', ')
      ] = Object.fromEntries(media);
  }
  return result;
};
