export type PaletteScaleAlgorithm = 'legacy' | 'material-inspired' | 'radix-inspired';

// These curves borrow the tonal intent of the named systems, not their color engines.
// Material's HCT and Radix's curated 12-step scales require their own implementations.
const palettePosition = (
  index: number,
  denominator: number,
  algorithm: PaletteScaleAlgorithm,
): number => {
  const position = index / denominator;
  if (algorithm === 'material-inspired') return 0.5 - Math.cos(Math.PI * position) / 2;
  if (algorithm === 'radix-inspired') {
    return position < 0.5 ? 2 * position * position : 1 - 2 * (1 - position) ** 2;
  }
  return position;
};

export const paletteLightness = (
  index: number,
  anchorIndex: number,
  length: number,
  baseLightness: number,
  firstLightness: number,
  lastLightness: number,
  algorithm: PaletteScaleAlgorithm,
): number => {
  if (algorithm === 'legacy') {
    if (anchorIndex < 0) {
      return firstLightness + ((lastLightness - firstLightness) * index) / Math.max(1, length - 1);
    }
    if (index < anchorIndex) {
      return firstLightness + ((baseLightness - firstLightness) * index) / Math.max(1, anchorIndex);
    }
    return (
      baseLightness +
      ((lastLightness - baseLightness) * (index - anchorIndex)) /
        Math.max(1, length - 1 - anchorIndex)
    );
  }
  if (anchorIndex < 0) {
    return (
      firstLightness +
      (lastLightness - firstLightness) * palettePosition(index, Math.max(1, length - 1), algorithm)
    );
  }
  if (index < anchorIndex) {
    return (
      firstLightness +
      (baseLightness - firstLightness) * palettePosition(index, Math.max(1, anchorIndex), algorithm)
    );
  }
  return (
    baseLightness +
    (lastLightness - baseLightness) *
      palettePosition(index - anchorIndex, Math.max(1, length - 1 - anchorIndex), algorithm)
  );
};
