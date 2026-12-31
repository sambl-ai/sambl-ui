import type { UiComponentConfig, UiConfig } from '../types';
import { isRecord } from './json';

/** Preserve sibling slots and selectors when extending a recipe or a variant value. */
function mergeRecords(
  original: Record<string, unknown>,
  extension: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...original };
  for (const [key, value] of Object.entries(extension)) {
    const previous = merged[key];
    merged[key] = isRecord(previous) && isRecord(value) ? mergeRecords(previous, value) : value;
  }
  return merged;
}

export function mergeComponents(
  ...collections: UiConfig['components'][]
): NonNullable<UiConfig['components']> {
  const result: NonNullable<UiConfig['components']> = {};
  for (const collection of collections) {
    for (const [name, config] of Object.entries(collection ?? {})) {
      result[name] = mergeRecords(result[name] ?? {}, config) as UiComponentConfig;
    }
  }
  return result;
}
