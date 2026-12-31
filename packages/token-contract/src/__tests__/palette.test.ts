import { describe, expect, it } from 'vitest';
import { createModeColorLeaf, createRecursiveModeColorLeaf, derivePaletteScale } from '../palette';

describe('palette helpers', () => {
  it('derives numeric palette steps from a base color', () => {
    const scale = derivePaletteScale({
      baseColor: '#0d99ff',
      labels: ['100', '200', '300'],
    });

    expect(scale).toHaveLength(3);
    expect(scale.map((step) => step.label)).toEqual(['100', '200', '300']);
    expect(scale[0]?.color).toMatch(/^#[0-9a-f]{6}$/);
    expect(scale[0]?.color).not.toBe(scale[2]?.color);
  });

  it('preserves manual overrides when regenerating scale values', () => {
    const scale = derivePaletteScale({
      baseColor: '#0d99ff',
      labels: ['100', '200', '300'],
      manualOverrides: {
        '200': '#ff0000',
      },
    });

    expect(scale.find((step) => step.label === '200')?.color).toBe('#ff0000');
  });

  it('preserves a source color exactly at an explicit anchor', () => {
    const scale = derivePaletteScale({
      anchorLabel: '500',
      baseColor: '#123456',
      labels: ['100', '300', '500', '700', '900'],
    });

    expect(scale.find((step) => step.label === '500')?.color).toBe('#123456');
    expect(scale[0]?.color).not.toBe(scale.at(-1)?.color);
  });

  it('keeps legacy scale rounding unchanged', () => {
    const scale = derivePaletteScale({
      algorithm: 'legacy',
      anchorLabel: '400',
      baseColor: '#a1d1a0',
      labels: Array.from({ length: 14 }, (_, index) => String((index + 1) * 100)),
    });
    expect(scale.find((step) => step.label === '1400')?.color).toBe('#193419');
  });

  it.each(['material-inspired', 'radix-inspired'] as const)(
    'generates a distinct %s scale while preserving the anchor and overrides',
    (algorithm) => {
      const input = {
        anchorLabel: '500',
        baseColor: '#0d99ff',
        labels: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
      };
      const legacy = derivePaletteScale(input);
      const scale = derivePaletteScale({
        ...input,
        algorithm,
        manualOverrides: { '300': '#abcdef' },
      });
      expect(scale.find((step) => step.label === '500')?.color).toBe('#0d99ff');
      expect(scale.find((step) => step.label === '300')?.color).toBe('#abcdef');
      expect(scale[0]?.color).not.toBe(legacy[0]?.color);
      expect(scale.every((step) => /^#[0-9a-f]{6}$/.test(step.color))).toBe(true);
    },
  );

  it('creates recursive mode color leaves', () => {
    const leaf = createRecursiveModeColorLeaf('brand', 'theme', {
      default: {
        dark: '#000000',
        light: '#ffffff',
      },
    });

    expect(leaf.type).toBe('modes');
    if (leaf.type !== 'modes') {
      return;
    }

    expect(leaf.value.collection).toBe('brand');
    expect(leaf.value.valueType).toBe('modes');
  });

  it('creates theme mode color leaves', () => {
    const leaf = createModeColorLeaf('theme', {
      dark: '#111111',
      light: '#ffffff',
    });

    expect(leaf.type).toBe('modes');
  });
});
