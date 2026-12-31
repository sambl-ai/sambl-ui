import type { TokenLeaf, TokenModesValue } from '../contracts';
import { type PaletteScaleAlgorithm, paletteLightness } from './internal/curves';

export type { PaletteScaleAlgorithm } from './internal/curves';

export type PaletteTheme = 'dark' | 'light';

export type DerivedPaletteStep = {
  color: string;
  label: string;
};

export type DerivePaletteScaleInput = {
  algorithm?: PaletteScaleAlgorithm;
  anchorLabel?: string;
  baseColor: string;
  labels?: string[];
  manualOverrides?: Record<string, string>;
  steps?: number;
  theme?: PaletteTheme;
};

type RgbColor = {
  b: number;
  g: number;
  r: number;
};

type HslColor = {
  h: number;
  l: number;
  s: number;
};

const DEFAULT_STEP_COUNT = 9;

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

const normalizeHexColor = (value: string): string => {
  const normalized = value.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(normalized)) {
    return `#${normalized
      .split('')
      .map((part) => `${part}${part}`)
      .join('')}`.toLowerCase();
  }

  if (/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return `#${normalized}`.toLowerCase();
  }

  return '#000000';
};

const hexToRgb = (value: string): RgbColor => {
  const normalized = normalizeHexColor(value).slice(1);
  return {
    b: Number.parseInt(normalized.slice(4, 6), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    r: Number.parseInt(normalized.slice(0, 2), 16),
  };
};

const rgbToHsl = (rgb: RgbColor): HslColor => {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;

  if (max === min) {
    return { h: 0, l: lightness * 100, s: 0 };
  }

  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue = 0;

  if (max === r) {
    hue = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    hue = (b - r) / delta + 2;
  } else {
    hue = (r - g) / delta + 4;
  }

  return {
    h: (hue / 6) * 360,
    l: lightness * 100,
    s: saturation * 100,
  };
};

const hueToRgb = (p: number, q: number, input: number): number => {
  let t = input;
  if (t < 0) {
    t += 1;
  }
  if (t > 1) {
    t -= 1;
  }
  if (t < 1 / 6) {
    return p + (q - p) * 6 * t;
  }
  if (t < 1 / 2) {
    return q;
  }
  if (t < 2 / 3) {
    return p + (q - p) * (2 / 3 - t) * 6;
  }
  return p;
};

const hslToHex = ({ h, l, s }: HslColor): string => {
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  const hue = (((h % 360) + 360) % 360) / 360;

  if (saturation === 0) {
    const gray = Math.round(lightness * 255);
    const channel = gray.toString(16).padStart(2, '0');
    return `#${channel}${channel}${channel}`;
  }

  const q =
    lightness < 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const r = Math.round(hueToRgb(p, q, hue + 1 / 3) * 255);
  const g = Math.round(hueToRgb(p, q, hue) * 255);
  const b = Math.round(hueToRgb(p, q, hue - 1 / 3) * 255);

  return `#${r.toString(16).padStart(2, '0')}${g
    .toString(16)
    .padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
};

const resolveLabels = (steps: number, labels?: string[]): string[] => {
  if (labels && labels.length > 0) {
    return labels;
  }

  return Array.from({ length: steps }, (_, index) => String((index + 1) * 100));
};

export const derivePaletteScale = ({
  algorithm = 'legacy',
  anchorLabel,
  baseColor,
  labels,
  manualOverrides = {},
  steps = DEFAULT_STEP_COUNT,
  theme = 'light',
}: DerivePaletteScaleInput): DerivedPaletteStep[] => {
  const normalizedBase = normalizeHexColor(baseColor);
  const hsl = rgbToHsl(hexToRgb(normalizedBase));
  const resolvedLabels = resolveLabels(steps, labels);
  const anchorIndex = anchorLabel ? resolvedLabels.indexOf(anchorLabel) : -1;
  const terminalLightness = theme === 'dark' ? 90 : 15;
  const initialLightness = theme === 'dark' ? 10 : 95;

  return resolvedLabels.map((label, index) => {
    if (index === anchorIndex) {
      return { color: normalizedBase, label };
    }
    const lightness = paletteLightness(
      index,
      anchorIndex,
      resolvedLabels.length,
      hsl.l,
      initialLightness,
      terminalLightness,
      algorithm,
    );
    const saturation =
      algorithm === 'legacy' || resolvedLabels.length < 2
        ? hsl.s
        : hsl.s *
          (algorithm === 'material-inspired'
            ? 0.8 + 0.2 * (1 - Math.abs(0.5 - index / (resolvedLabels.length - 1)) * 2)
            : 0.7 + 0.3 * (1 - Math.abs(0.5 - index / (resolvedLabels.length - 1)) * 2));

    return {
      color: normalizeHexColor(
        manualOverrides[label] ?? hslToHex({ h: hsl.h, l: lightness, s: saturation }),
      ),
      label,
    };
  });
};

export const createColorLeaf = (value: string): TokenLeaf => {
  return {
    type: 'color',
    value: normalizeHexColor(value),
  };
};

export const createModeColorLeaf = (
  collection: string,
  values: Record<string, string>,
): TokenLeaf => {
  return {
    type: 'modes',
    value: {
      collection,
      valueType: 'color',
      values: Object.fromEntries(
        Object.entries(values).map(([mode, value]) => [mode, normalizeHexColor(value)]),
      ),
    },
  };
};

export const createRecursiveModeColorLeaf = (
  outerCollection: string,
  innerCollection: string,
  values: Record<string, Record<string, string>>,
): TokenLeaf => {
  const normalizedValues: Record<string, TokenModesValue> = {};

  for (const [outerMode, innerValues] of Object.entries(values)) {
    normalizedValues[outerMode] = {
      collection: innerCollection,
      valueType: 'color',
      values: Object.fromEntries(
        Object.entries(innerValues).map(([innerMode, value]) => [
          innerMode,
          normalizeHexColor(value),
        ]),
      ),
    };
  }

  return {
    type: 'modes',
    value: {
      collection: outerCollection,
      valueType: 'modes',
      values: normalizedValues,
    },
  };
};
