export type RichIconShapePath = {
  /** Closed SVG path used by both the content mask and its outline. */
  path: string;
  viewBox?: string;
};

const paths = {
  circle: 'M40 0a40 40 0 1 1 0 80a40 40 0 1 1 0-80Z',
  rectangle: 'M0 0H80V80H0Z',
  squircle:
    'M2.382 19.757C4.435 11.158 11.158 4.435 19.757 2.382C33.063 -0.794 46.937 -0.794 60.243 2.382C68.842 4.435 75.565 11.158 77.618 19.757C80.794 33.063 80.794 46.937 77.618 60.243C75.565 68.842 68.842 75.565 60.243 77.618C46.937 80.794 33.063 80.794 19.757 77.618C11.158 75.565 4.435 68.842 2.382 60.243C-0.794 46.937 -0.794 33.063 2.382 19.757Z',
} as const;

export type RichIconShape = keyof typeof paths | RichIconShapePath;

export const shapeGeometry = (shape: RichIconShape): Required<RichIconShapePath> =>
  typeof shape === 'string'
    ? { path: paths[shape], viewBox: '0 0 80 80' }
    : { ...shape, viewBox: shape.viewBox ?? '0 0 80 80' };

const attribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function shapeMask(shape: RichIconShape): string {
  const { path, viewBox } = shapeGeometry(shape);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${attribute(viewBox)}" preserveAspectRatio="none"><path d="${attribute(path)}" fill="black" fill-rule="evenodd"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
