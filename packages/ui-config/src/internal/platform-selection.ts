import {
  getPlatformCollection,
  type TokenContractV1,
  type TokenModeCollectionDefinition,
} from '@sambl/token-contract';
import type { UiConfig, UiPlatformSelection } from '../types';

// Runtime builds load one mode. Full exports can still request all platform branches.
export function runtimePlatform(contract: TokenContractV1, platform?: string) {
  if (platform !== undefined) return platform;
  const collection = getPlatformCollection(contract);
  const modes = collection && contract.modeCollections[collection]?.modes;
  if (!modes) return undefined;
  // Token Contract stores each collection's default as the first mode.
  return modes.includes('web') ? 'web' : modes[0];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Retain aliases and nested mode types while removing every unselected platform branch. */
function projectValue(value: unknown, selection: UiPlatformSelection): unknown {
  if (Array.isArray(value)) return value.map((entry) => projectValue(entry, selection));
  if (!isRecord(value)) return value;
  if (value.collection === selection.collection && isRecord(value.values)) {
    if (!Object.hasOwn(value.values, selection.mode))
      throw new Error(`Token has no value for ${selection.collection}.${selection.mode}`);
    return {
      ...value,
      values: { [selection.mode]: projectValue(value.values[selection.mode], selection) },
    };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, projectValue(child, selection)]),
  );
}

function projectCollection(
  definition: TokenModeCollectionDefinition,
  mode: string,
): TokenModeCollectionDefinition {
  if (!definition.media) return definition;
  return {
    ...definition,
    media: {
      breakpoints: Object.fromEntries(
        Object.entries(definition.media.breakpoints).map(([name, breakpoint]) => {
          const { platforms, ...common } = breakpoint;
          return [name, { ...common, ...platforms?.[mode] }];
        }),
      ),
    },
  };
}

export function selectPlatform(
  source: TokenContractV1,
  config: UiConfig,
  mode: string,
): { contract: TokenContractV1; config: UiConfig; selection: UiPlatformSelection } {
  const collection = getPlatformCollection(source);
  if (!collection) throw new Error('Select a platform collection before compiling a platform');
  if (!source.modeCollections[collection]?.modes.includes(mode))
    throw new Error(`Unknown platform mode ${collection}.${mode}`);
  const selection = { collection, mode };
  const projected = projectValue(source, selection) as TokenContractV1;
  const modeCollections = Object.fromEntries(
    Object.entries(projected.modeCollections).map(([name, definition]) => [
      name,
      {
        ...projectCollection(definition, mode),
        ...(name === collection ? { modes: [mode] } : {}),
      },
    ]),
  );
  const modeSelectors = Object.fromEntries(
    Object.entries(config.modeSelectors ?? {}).filter(([name]) => name !== collection),
  );
  return {
    contract: { ...projected, modeCollections },
    config: { ...config, modeSelectors },
    selection,
  };
}
