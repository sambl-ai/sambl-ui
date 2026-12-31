import type { TokenContractV1 } from '../contracts';
import { isRecord } from './json';

const pixelWidthPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?px$/;

const normalizeBounds = (bounds: unknown): void => {
  if (!isRecord(bounds)) return;
  for (const key of ['minWidth', 'maxWidth'] as const) {
    const value = bounds[key];
    if (typeof value === 'string' && pixelWidthPattern.test(value)) {
      bounds[key] = Number.parseFloat(value);
    }
  }
};

/** Canonical contract storage uses numbers for pixel widths; rem and em retain their units. */
export const normalizeMediaWidths = (contract: TokenContractV1): void => {
  for (const definition of Object.values(contract.modeCollections)) {
    if (!isRecord(definition) || !isRecord(definition.media)) continue;
    const breakpoints = definition.media.breakpoints;
    if (!isRecord(breakpoints)) continue;
    for (const breakpoint of Object.values(breakpoints)) {
      normalizeBounds(breakpoint);
      if (!isRecord(breakpoint) || !isRecord(breakpoint.platforms)) continue;
      for (const bounds of Object.values(breakpoint.platforms)) normalizeBounds(bounds);
    }
  }
};
