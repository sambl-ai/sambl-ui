import {
  getMediaCollection,
  getPlatformCollection,
  type TokenContractV1,
  type TokenContractValidationIssue,
  type TokenMediaWidth,
} from '@sambl/token-contract';
import { modeConditionName } from './tokens';

type MediaConditionResult = {
  /** Min-width selectors suitable for resolving mode-aware tokens. */
  selectors: Record<string, Record<string, string>>;
  /** Panda conditions for responsive style props. */
  conditions: Record<string, string>;
  /** Only contract-authored media names and their upper bounds belong in JSX. */
  publicConditions: Record<string, string>;
  diagnostics: TokenContractValidationIssue[];
};

const pascal = (value: string): string =>
  value.replace(/(^|-)([a-z])/g, (_, _dash: string, letter: string) => letter.toUpperCase());

type BareAlias = { selector: string; path: string };

const cssWidth = (value: TokenMediaWidth | undefined): string | undefined =>
  typeof value === 'number' ? `${value}px` : value;

export const defaultMediaPlatform = (contract: TokenContractV1): string | undefined => {
  const collection = getPlatformCollection(contract);
  const modes = collection ? (contract.modeCollections[collection]?.modes ?? []) : [];
  return modes.includes('web') ? 'web' : modes[0];
};

const recordModeConditions = (
  conditions: Record<string, string>,
  aliases: Map<string, BareAlias[]>,
  collection: string,
  mode: string,
  bounds: { minWidth?: string; maxWidth?: string },
  path: string,
): void => {
  if (bounds.minWidth) {
    const selector = `@media (min-width: ${bounds.minWidth})`;
    conditions[modeConditionName(collection, mode)] = selector;
    aliases.set(mode, [...(aliases.get(mode) ?? []), { selector, path }]);
  }
  if (bounds.maxWidth) {
    const selector = `@media (max-width: ${bounds.maxWidth})`;
    const alias = `max${pascal(mode)}`;
    conditions[`max${pascal(collection)}${pascal(mode)}`] = selector;
    aliases.set(alias, [...(aliases.get(alias) ?? []), { selector, path }]);
  }
};

/** Resolve a platform override, retaining common bounds when an override omits one side. */
export const mediaBoundsFor = (
  contract: TokenContractV1,
  collection: string,
  mode: string,
  platform = defaultMediaPlatform(contract),
): { minWidth?: string; maxWidth?: string } | undefined => {
  if (getMediaCollection(contract) !== collection) return undefined;
  const breakpoint = contract.modeCollections[collection]?.media?.breakpoints[mode];
  if (!breakpoint) return undefined;
  const platformCollection = getPlatformCollection(contract);
  const activePlatform =
    platform &&
    platformCollection &&
    contract.modeCollections[platformCollection]?.modes.includes(platform);
  const override = activePlatform ? breakpoint.platforms?.[platform] : undefined;
  return {
    minWidth: cssWidth(override?.minWidth ?? breakpoint.minWidth),
    maxWidth: cssWidth(override?.maxWidth ?? breakpoint.maxWidth),
  };
};

export const buildMediaConditions = (
  contract: TokenContractV1,
  platform = defaultMediaPlatform(contract),
): MediaConditionResult => {
  const selectors: MediaConditionResult['selectors'] = Object.create(null);
  const conditions: MediaConditionResult['conditions'] = {};
  const diagnostics: TokenContractValidationIssue[] = [];
  const publicConditions: Record<string, string> = Object.create(null);
  const bareAliases = new Map<string, BareAlias[]>();

  for (const [collection, definition] of Object.entries(contract.modeCollections)) {
    if (getMediaCollection(contract) !== collection || !definition.media) continue;
    selectors[collection] = Object.create(null);
    for (const mode of definition.modes) {
      const bounds = mediaBoundsFor(contract, collection, mode, platform);
      if (!bounds) continue;
      const path = `modeCollections.${collection}.media.breakpoints.${mode}`;
      if (bounds.minWidth) selectors[collection][mode] = `@media (min-width: ${bounds.minWidth})`;
      else if (bounds.maxWidth)
        selectors[collection][mode] = `@media (max-width: ${bounds.maxWidth})`;
      else
        diagnostics.push({
          code: 'SCHEMA_INVALID',
          severity: 'warning',
          path,
          message: 'This breakpoint has no common bounds or bounds for the active platform',
        });
      recordModeConditions(conditions, bareAliases, collection, mode, bounds, path);
    }
  }

  for (const [alias, owners] of bareAliases) {
    if (owners.length === 1 && !Object.hasOwn(conditions, alias)) {
      const selector = owners[0]?.selector;
      if (selector) {
        conditions[alias] = selector;
        publicConditions[alias] = selector;
      }
      continue;
    }
    diagnostics.push({
      code: 'SCHEMA_INVALID',
      message: `Responsive alias ${alias} is ambiguous; use a collection-qualified condition`,
      path: owners.map(({ path }) => path).join(', '),
      severity: 'warning',
    });
  }
  return { selectors, conditions, publicConditions, diagnostics };
};
