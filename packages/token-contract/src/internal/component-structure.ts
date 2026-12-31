import type { TokenContractValidationIssue } from '../contracts';
import { isRecord } from './json';

const invalid = (path: string): TokenContractValidationIssue => ({
  code: 'SCHEMA_INVALID',
  path,
  message: 'Expected an object',
  severity: 'error',
});

/** Imported JSON must be traversable before migrating or resolving component metadata. */
export function componentStructureIssue(components: unknown) {
  if (!isRecord(components)) return invalid('components');
  for (const section of ['items', 'shared'] as const) {
    const entries = components[section];
    if (section === 'shared' && entries === undefined) continue;
    if (!isRecord(entries)) return invalid(`components.${section}`);
    for (const [name, entry] of Object.entries(entries)) {
      if (!isRecord(entry)) return invalid(`components.${section}.${name}`);
    }
  }
  if (components.categories !== undefined && !isRecord(components.categories))
    return invalid('components.categories');
}
