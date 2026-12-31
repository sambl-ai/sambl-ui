import { describe, expect, it } from 'vitest';
import { mergeComponents } from '../internal/merge-components';
import type { UiConfig } from '../types';

describe('composed component recipes', () => {
  it('extends nested variants and selectors without dropping sibling slots or mutating inputs', () => {
    const base: UiConfig['components'] = {
      input: {
        base: { root: { '&[data-disabled]': { opacity: 0.5, cursor: 'default' } } },
        variants: {
          size: {
            '600': { root: { minHeight: '56px' }, loader: { width: '24px' } },
            '400': { root: { minHeight: '40px' } },
          },
        },
        propertyMap: { root: { size: 'height', radius: 'borderRadius' } },
      },
    };
    const extension: UiConfig['components'] = {
      input: {
        base: { root: { '&[data-disabled]': { cursor: 'not-allowed' } } },
        variants: { size: { '600': { 'clear-button': { width: '24px' } } } },
        propertyMap: { root: { size: 'minHeight' } },
      },
    };
    const before = JSON.stringify({ base, extension });
    const result = mergeComponents(base, extension);
    expect(result.input?.variants?.size).toEqual({
      '600': {
        root: { minHeight: '56px' },
        loader: { width: '24px' },
        'clear-button': { width: '24px' },
      },
      '400': { root: { minHeight: '40px' } },
    });
    expect(result.input?.base?.root?.['&[data-disabled]']).toEqual({
      opacity: 0.5,
      cursor: 'not-allowed',
    });
    expect(result.input?.propertyMap?.root).toEqual({ size: 'minHeight', radius: 'borderRadius' });
    expect(JSON.stringify({ base, extension })).toBe(before);
  });
});
