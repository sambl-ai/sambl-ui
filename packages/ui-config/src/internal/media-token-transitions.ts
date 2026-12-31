import type { TokenContractV1 } from '@sambl/token-contract';

type ResolvedTokenContext = {
  context: Record<string, string>;
  value: string | number | undefined;
};

/** Keep the first breakpoint and every value transition in a monotonic min-width series. */
export const mediaTokenTransitions = (
  contract: TokenContractV1,
  collections: string[],
  selectors: Record<string, Record<string, string>>,
  resolved: ResolvedTokenContext[],
): ResolvedTokenContext[] => {
  const mediaCollections = collections.filter((collection) =>
    Object.values(selectors[collection] ?? {}).some((selector) => selector.startsWith('@media')),
  );
  if (mediaCollections.length !== 1) return resolved;
  const collection = mediaCollections[0];
  if (!collection) return resolved;
  const modes = contract.modeCollections[collection]?.modes ?? [];
  let previousWidth = -1;
  let unit: string | undefined;
  for (const mode of modes) {
    const match = selectors[collection]?.[mode]?.match(
      /^@media \(min-width: (\d+(?:\.\d+)?)(px|em|rem)\)$/,
    );
    if (!match) return resolved;
    const width = Number(match[1]);
    if (width <= previousWidth || (unit !== undefined && unit !== match[2])) return resolved;
    previousWidth = width;
    unit = match[2];
  }
  const groups = new Map<string, Map<string, ResolvedTokenContext>>();
  for (const entry of resolved) {
    const mode = entry.context[collection];
    if (!mode) return resolved;
    const key = JSON.stringify(
      Object.entries(entry.context).filter(([name]) => name !== collection),
    );
    const group = groups.get(key) ?? new Map<string, ResolvedTokenContext>();
    group.set(mode, entry);
    groups.set(key, group);
  }
  const redundantModes = new Set<string>();
  for (const [index, mode] of modes.entries()) {
    const previousMode = modes[index - 1];
    if (!previousMode) continue;
    // Keep every scope reset if any context changes. Combined ancestor selectors
    // can overlap in nested scopes, so pruning one context alone changes the cascade.
    if (
      [...groups.values()].every((group) => {
        const value = group.get(mode)?.value;
        return value !== undefined && value === group.get(previousMode)?.value;
      })
    )
      redundantModes.add(mode);
  }
  return resolved.filter((entry) => !redundantModes.has(entry.context[collection] ?? ''));
};
