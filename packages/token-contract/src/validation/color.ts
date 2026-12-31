const colorFunctionPattern = /^(?<name>rgba?|hsla?)\((?<body>.*)\)$/i;

const splitWhitespace = (value: string): string[] => {
  return value.split(/\s+/).filter(Boolean);
};

const parseFiniteNumber = (value: string): number | null => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parsePercent = (value: string): number | null => {
  if (!value.endsWith('%')) {
    return null;
  }
  return parseFiniteNumber(value.slice(0, -1));
};

const clamp01 = (value: number): number => {
  return Math.min(1, Math.max(0, value));
};

const parseRgbComponent = (value: string): number | null => {
  const percent = parsePercent(value);
  if (percent !== null) {
    return percent >= 0 && percent <= 100 ? percent / 100 : null;
  }

  const number = parseFiniteNumber(value);
  return number !== null && number >= 0 && number <= 255 ? number / 255 : null;
};

const parseAlpha = (value: string): number | null => {
  const percent = parsePercent(value);
  if (percent !== null) {
    return percent >= 0 && percent <= 100 ? percent / 100 : null;
  }

  const number = parseFiniteNumber(value);
  return number !== null && number >= 0 && number <= 1 ? number : null;
};

const parseHueDegrees = (value: string): number | null => {
  const match = /^(?<number>[+-]?(?:\d+\.?\d*|\.\d+))(?<unit>deg|grad|rad|turn)?$/i.exec(value);
  const number = match?.groups?.number ? parseFiniteNumber(match.groups.number) : null;
  if (number === null) {
    return null;
  }

  const unit = match?.groups?.unit?.toLowerCase();
  if (unit === 'rad') {
    return (number * 180) / Math.PI;
  }
  if (unit === 'grad') {
    return number * 0.9;
  }
  if (unit === 'turn') {
    return number * 360;
  }
  return number;
};

const splitMainAndAlpha = (body: string): { alpha: string | null; main: string } | null => {
  const parts = body.split('/').map((part) => part.trim());
  if (parts.length > 2) {
    return null;
  }
  return {
    alpha: parts[1] ?? null,
    main: parts[0] ?? '',
  };
};

export type ParsedColorLiteral = {
  a?: number;
  b: number;
  g: number;
  r: number;
};

const parseHexColor = (value: string): ParsedColorLiteral | null => {
  const normalized = value.trim().replace(/^#/, '');
  if (![3, 4, 6, 8].includes(normalized.length) || /[^0-9a-f]/i.test(normalized)) {
    return null;
  }

  const expanded =
    normalized.length <= 4
      ? normalized
          .split('')
          .map((character) => `${character}${character}`)
          .join('')
      : normalized;
  const alpha = expanded.length === 8 ? Number.parseInt(expanded.slice(6, 8), 16) / 255 : undefined;

  return {
    ...(alpha === undefined ? {} : { a: alpha }),
    b: Number.parseInt(expanded.slice(4, 6), 16) / 255,
    g: Number.parseInt(expanded.slice(2, 4), 16) / 255,
    r: Number.parseInt(expanded.slice(0, 2), 16) / 255,
  };
};

const parseRgbBody = (body: string): ParsedColorLiteral | null => {
  const parts = body.includes(',')
    ? body.split(',').map((part) => part.trim())
    : [...splitWhitespace(splitMainAndAlpha(body)?.main ?? ''), splitMainAndAlpha(body)?.alpha]
        .filter((part): part is string => Boolean(part))
        .map((part) => part.trim());
  if (parts.length !== 3 && parts.length !== 4) {
    return null;
  }

  const r = parseRgbComponent(parts[0] ?? '');
  const g = parseRgbComponent(parts[1] ?? '');
  const b = parseRgbComponent(parts[2] ?? '');
  const alpha = parts[3] ? parseAlpha(parts[3]) : undefined;
  if (r === null || g === null || b === null || alpha === null) {
    return null;
  }

  return {
    ...(alpha === undefined ? {} : { a: alpha }),
    b,
    g,
    r,
  };
};

const hueToRgb = (p: number, q: number, hue: number): number => {
  let normalized = hue;
  if (normalized < 0) {
    normalized += 1;
  }
  if (normalized > 1) {
    normalized -= 1;
  }
  if (normalized < 1 / 6) {
    return p + (q - p) * 6 * normalized;
  }
  if (normalized < 1 / 2) {
    return q;
  }
  if (normalized < 2 / 3) {
    return p + (q - p) * (2 / 3 - normalized) * 6;
  }
  return p;
};

const hslToRgb = (hue: number, saturation: number, lightness: number): ParsedColorLiteral => {
  const h = (((hue % 360) + 360) % 360) / 360;
  const s = clamp01(saturation);
  const l = clamp01(lightness);
  if (s === 0) {
    return { b: l, g: l, r: l };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    b: hueToRgb(p, q, h - 1 / 3),
    g: hueToRgb(p, q, h),
    r: hueToRgb(p, q, h + 1 / 3),
  };
};

const parseHslBody = (body: string): ParsedColorLiteral | null => {
  const parts = body.includes(',')
    ? body.split(',').map((part) => part.trim())
    : [...splitWhitespace(splitMainAndAlpha(body)?.main ?? ''), splitMainAndAlpha(body)?.alpha]
        .filter((part): part is string => Boolean(part))
        .map((part) => part.trim());
  if (parts.length !== 3 && parts.length !== 4) {
    return null;
  }

  const hue = parseHueDegrees(parts[0] ?? '');
  const saturation = parsePercent(parts[1] ?? '');
  const lightness = parsePercent(parts[2] ?? '');
  const alpha = parts[3] ? parseAlpha(parts[3]) : undefined;
  if (
    hue === null ||
    saturation === null ||
    lightness === null ||
    saturation < 0 ||
    saturation > 100 ||
    lightness < 0 ||
    lightness > 100 ||
    alpha === null
  ) {
    return null;
  }

  const color = hslToRgb(hue, saturation / 100, lightness / 100);
  return {
    ...(alpha === undefined ? {} : { a: alpha }),
    b: color.b,
    g: color.g,
    r: color.r,
  };
};

export const parseColorLiteral = (value: string): ParsedColorLiteral | null => {
  const normalized = value.trim();
  const hex = parseHexColor(normalized);
  if (hex) {
    return hex;
  }

  const match = colorFunctionPattern.exec(normalized);
  const name = match?.groups?.name.toLowerCase();
  const body = match?.groups?.body.trim() ?? '';
  if (!name || !body) {
    return null;
  }

  return name.startsWith('rgb') ? parseRgbBody(body) : parseHslBody(body);
};

export const isValidColorLiteral = (value: string): boolean => {
  return parseColorLiteral(value) !== null;
};
