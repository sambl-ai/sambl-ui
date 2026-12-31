import type { UiRecipeSite, UiRuntimeUsage } from '../types';

const names = (extra?: readonly string[], found?: readonly string[]) =>
  [...new Set([...(extra ?? []), ...(found ?? [])])].sort();

/** The CLI and Vite select the same data independent of file visitation order. */
export function runtimeUsage(extra: Partial<UiRuntimeUsage>, found?: UiRuntimeUsage) {
  // An explicit component is a promise that callers outside the scan may use any combination.
  const sites: UiRecipeSite[] = (extra.components ?? []).map((component) => ({
    component,
    part: '*',
    props: {},
  }));
  sites.push(...(extra.sites ?? []), ...(found?.sites ?? []));
  return {
    components: names(extra.components, found?.components),
    tokens: names(extra.tokens, found?.tokens),
    presets: names(extra.presets, found?.presets),
    recipes: extra.recipes,
    sites,
  };
}
