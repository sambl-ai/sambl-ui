import {
  getMediaCollection,
  getPlatformCollection,
  type TokenContractV1,
  type TokenContractValidationIssue,
} from '@sambl/token-contract';
import type { UiConfig } from '../types';
import { splitSelectors } from './css-selectors';
import { buildMediaConditions, defaultMediaPlatform } from './media';
import { modeAttributeName, modeScope } from './mode-attributes';
import type { StyleConditions } from './style-system';
import type { ValueResolver } from './style-values';
import { scopeMediaFallback } from './token-scopes';
import { compilePandaTokens, modeConditionName } from './tokens';

export const modeConfiguration = (
  contract: TokenContractV1,
  config: UiConfig,
  platform = defaultMediaPlatform(contract),
  fixedPlatformCollection?: string,
) => {
  const media = buildMediaConditions(contract, platform);
  const selectors: Record<string, Record<string, string>> = Object.create(null);
  const conditions = { ...media.conditions };
  const origins = new Map<string, string>();
  const issues: TokenContractValidationIssue[] = [...media.diagnostics];
  for (const [collection, definition] of Object.entries(contract.modeCollections)) {
    selectors[collection] = Object.create(null);
    for (const [index, mode] of definition.modes.entries()) {
      if (collection === fixedPlatformCollection) {
        selectors[collection][mode] = '';
        continue;
      }
      const selector =
        config.modeSelectors?.[collection]?.[mode] ??
        media.selectors[collection]?.[mode] ??
        `${modeScope(collection, mode)} &`;
      selectors[collection][mode] = selector;
      const name = modeConditionName(collection, mode);
      const origin = `${collection}/${mode}`;
      if (origins.has(name) && origins.get(name) !== origin) {
        issues.push({
          code: 'SCHEMA_INVALID',
          path: `modeCollections.${collection}.modes.${index}`,
          message: `Panda condition ${name} collides with ${origins.get(name)}`,
          severity: 'error',
        });
      }
      origins.set(name, origin);
      if (selector && index > 0) conditions[name] = selector;
    }
  }
  return { selectors, conditions, issues };
};

export const responsiveConditions = (
  contract: TokenContractV1,
  platform?: string,
): StyleConditions => {
  const platformCollection = getPlatformCollection(contract);
  if (platform !== undefined || !platformCollection)
    return Object.fromEntries(
      Object.entries(buildMediaConditions(contract, platform).publicConditions).map(
        ([name, query]) => [name, [{ query }]],
      ),
    );
  const result: StyleConditions = {};
  const platforms = contract.modeCollections[platformCollection]?.modes ?? [];
  const attribute = modeAttributeName(platformCollection);
  for (const [name, query] of Object.entries(buildMediaConditions(contract).publicConditions)) {
    result[name] = [{ query, selector: `&:where(:not([${attribute}], [${attribute}] *))` }];
  }
  for (const platform of platforms) {
    const scope = modeScope(platformCollection, platform);
    for (const [name, query] of Object.entries(
      buildMediaConditions(contract, platform).publicConditions,
    )) {
      result[name] ??= [];
      result[name].push({
        query,
        selector: `${scope}&, ${scope} &`,
      });
    }
  }
  return result;
};

/** Keep media variables scoped to the selected platform, including scopes set on the root itself. */
export const scopePlatformCss = (
  css: Record<string, unknown>,
  platform: string,
  collection = 'platform',
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(css).map(([selector, value]) => {
      if (selector.startsWith('@'))
        return [selector, scopePlatformCss(value as Record<string, unknown>, platform, collection)];
      const scope = modeScope(collection, platform);
      const scoped = splitSelectors(selector).flatMap((part) =>
        part === ':where(:root, :host)' ? [scope] : [`${scope}${part}`, `${scope} ${part}`],
      );
      return [[...new Set(scoped)].join(', '), value];
    }),
  );

export const appendPlatformTokens = (
  contract: TokenContractV1,
  resolve: ValueResolver,
  config: UiConfig,
  globalCss: Record<string, unknown>,
): void => {
  const platformCollection = getPlatformCollection(contract);
  if (!getMediaCollection(contract) || !platformCollection) return;
  const platforms = contract.modeCollections[platformCollection]?.modes ?? [];
  const overrides = platforms.map((platform) => {
    const modes = modeConfiguration(contract, config, platform);
    const tokens = compilePandaTokens(contract, resolve, modes.selectors, true);
    return { platform, css: tokens.globalCss };
  });
  const mediaVariables = new Set<string>();
  const collectVariables = (css: Record<string, unknown>): void => {
    for (const [key, value] of Object.entries(css)) {
      if (key.startsWith('--')) mediaVariables.add(key);
      else if (value && typeof value === 'object')
        collectVariables(value as Record<string, unknown>);
    }
  };
  for (const { css } of overrides) collectVariables(css);
  // Default breakpoints are a fallback only. Otherwise a later web breakpoint can
  // override an explicit platform on the document root after media rules are sorted.
  const attribute = modeAttributeName(platformCollection);
  const fallback = `:where(:not([${attribute}], [${attribute}] *))`;
  for (const [query, styles] of Object.entries(globalCss)) {
    if (!query.startsWith('@media')) continue;
    globalCss[query] = scopeMediaFallback(
      styles as Record<string, unknown>,
      mediaVariables,
      fallback,
    );
  }
  for (const { platform, css } of overrides) {
    for (const [key, value] of Object.entries(
      scopePlatformCss(css, platform, platformCollection),
    )) {
      globalCss[key] = { ...((globalCss[key] as object) ?? {}), ...(value as object) };
    }
  }
};

export const orderMediaCss = (css: Record<string, unknown>): Record<string, unknown> => {
  const width = (query: string) =>
    Number(query.match(/([\d.]+)(px|em|rem)/)?.[1] ?? 0) * (/rem|em/.test(query) ? 16 : 1);
  return Object.fromEntries(
    Object.entries(css)
      .sort(([left], [right]) => {
        const leftMedia = left.startsWith('@media');
        const rightMedia = right.startsWith('@media');
        if (leftMedia !== rightMedia) return Number(leftMedia) - Number(rightMedia);
        if (!leftMedia) return 0;
        const leftMax = left.includes('max-width');
        const rightMax = right.includes('max-width');
        if (leftMax !== rightMax) return Number(rightMax) - Number(leftMax);
        return leftMax ? width(right) - width(left) : width(left) - width(right);
      })
      .map(([key, value]) => [
        key,
        key.startsWith('@') ? orderMediaCss(value as Record<string, unknown>) : value,
      ]),
  );
};
