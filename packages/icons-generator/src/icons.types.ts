export type IconColorMode = 'monochrome' | 'preserve';

export type GenerateIconsOptions = {
  inputDir: string;
  outputDir: string;
  /** Defaults to monochrome, which exposes SVG paints through currentColor. */
  colorMode?: IconColorMode;
};

export type GeneratedIcon = { name: string; fileName: string; source: string };
