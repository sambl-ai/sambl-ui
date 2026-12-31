import type { StyleTokens, UiConfigCompilation, UiRuntimeConfig } from '../types';
import { type RecipeSelections, selectDefinitions } from './narrow-recipes';
import { compileSelectedCss } from './runtime-archive';
import { requireRuntimeConfig } from './runtime-config';

function selectEntries<T>(source: Record<string, T>, names: ReadonlySet<string>, kind: string) {
  for (const name of names) {
    if (!Object.hasOwn(source, name)) throw new Error(`Unknown ${kind} "${name}"`);
  }
  // Retain the compiler's cascade order independently of source file discovery order.
  return Object.fromEntries(Object.entries(source).filter(([name]) => names.has(name)));
}

function tokenNames(category: string, key: string) {
  const aliases = [key];
  if (category === 'colors')
    aliases.push(`${key.startsWith('palette.') ? 'core' : 'semantic'}.${key}`);
  return aliases.flatMap((alias) => [alias, `${category}:${alias}`]);
}

/** A bare style prop alias may be valid in several categories. The scanner qualifies it. */
function selectTokens(source: StyleTokens, tokens: readonly string[]): StyleTokens {
  if (!tokens.length) return {};
  if (tokens.includes('*')) return source;
  const requested = new Set(tokens.map((token) => token.replace(/(^|:)\{(.+)\}$/, '$1$2')));
  const missing = new Set(requested);
  const selected: StyleTokens = {};
  for (const [category, values] of Object.entries(source)) {
    const entries = Object.entries(values).filter(([key]) => {
      const names = tokenNames(category, key);
      for (const name of names) missing.delete(name);
      return names.some((name) => requested.has(name));
    });
    if (entries.length) selected[category] = Object.fromEntries(entries);
  }
  if (missing.size) throw new Error(`Unknown style token "${[...missing].join('", "')}"`);
  return selected;
}

/** Build a portable subset. Recipe CSS references variables directly and needs no alias table. */
export function selectRuntimeConfig(
  result: UiConfigCompilation,
  selection: {
    recipes: readonly string[];
    tokens?: readonly string[];
    presets?: readonly string[];
    usage?: RecipeSelections;
  },
): UiRuntimeConfig {
  const full = requireRuntimeConfig(result);
  const presets = new Set(
    selection.presets?.includes('*')
      ? Object.keys(full.typography)
      : selection.presets?.map((key) =>
          Object.hasOwn(full.typography, key) ? key : key.replace(/^semantic\.typography\./, ''),
        ),
  );
  const { styles, runtime } = selectDefinitions(
    selectEntries(full.recipeDefinitions, new Set(selection.recipes), 'recipe'),
    selection.usage,
  );
  // Dropdown.Separator uses a Core spacing prop inside @sambl/ui, outside the app scan.
  const tokens = [...(selection.tokens ?? [])];
  if (runtime.dropdown && runtime.separator && full.styleTokens.spacing?.['core.space.100'])
    tokens.push('spacing:core.space.100');
  const config = {
    ...(full.platform ? { platform: full.platform } : {}),
    conditions: full.conditions,
    recipeDefinitions: styles,
    styleTokens: selectTokens(full.styleTokens, tokens),
    typography: selectEntries(full.typography, presets, 'typography preset'),
    typographyValues: selectEntries(full.typographyValues, presets, 'typography preset'),
  };
  return { ...config, recipeDefinitions: runtime, css: compileSelectedCss(result, config) };
}
