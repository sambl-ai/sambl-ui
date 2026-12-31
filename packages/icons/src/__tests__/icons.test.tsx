import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import * as color from '../color';
import * as icons from '../index';
import * as monochrome from '../mono';

describe('published icon components', () => {
  test('entrypoints expose disjoint icon sets and preserve the root API', () => {
    const monochromeNames = Object.keys(monochrome);
    const colorNames = Object.keys(color);
    expect(monochromeNames).toHaveLength(34);
    expect(colorNames).toHaveLength(5);
    expect(monochromeNames).toContain('PlusIcon');
    expect(colorNames).toContain('LogoSamblColorIcon');
    expect(monochromeNames).not.toContain('LogoSamblColorIcon');
    expect(colorNames).not.toContain('PlusIcon');
    expect(Object.keys(icons).sort()).toEqual([...monochromeNames, ...colorNames].sort());
  });

  test.each(Object.entries(icons))('%s forwards SVG props and accessible names', (_, Icon) => {
    const decorative = renderToStaticMarkup(<Icon size={20} data-test="decorative" />);
    expect(decorative).toContain('<svg');
    expect(decorative).toContain('viewBox=');
    expect(decorative).toContain('width="20"');
    expect(decorative).toContain('height="20"');
    expect(decorative).toContain('data-test="decorative"');
    expect(decorative).toContain('aria-hidden="true"');
    const named = renderToStaticMarkup(<Icon title="Sample" />);
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-labelledby=');
    expect(named).toContain('>Sample</title>');
    expect(named).not.toContain('aria-hidden="true"');
  });
});
