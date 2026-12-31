import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig } from '..';
import { orderMediaCss } from '../internal/mode-configuration';

const presetFrom = (
  source: string,
): {
  conditions: { extend: Record<string, string> };
  globalCss: Record<string, Record<string, unknown>>;
} => {
  const start = source.indexOf('{');
  const end = source.lastIndexOf(' as const;');
  return JSON.parse(source.slice(start, end));
};

describe('media contract compilation', () => {
  it('exports canonical numeric bounds without expanding authored component inheritance', () => {
    const contract = createDefaultTokenContract();
    const media = contract.modeCollections['size-class'].media;
    if (!media) throw new Error('Missing starter media');
    media.breakpoints.sm = { minWidth: '360px', maxWidth: '599px' };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const exported = JSON.parse(result.files['contract.json'] ?? '{}');
    expect(exported.modeCollections['size-class'].media.breakpoints.sm).toEqual({
      minWidth: 360,
      maxWidth: 599,
    });
    expect(exported.components.items['segmented-control'].layers).toEqual(
      contract.components.items['segmented-control']?.layers,
    );
    expect(media.breakpoints.sm.minWidth).toBe('360px');
  });

  it('compiles an arbitrarily named collection into web and platform-scoped variable overrides', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['compact', 'wide'],
      media: {
        breakpoints: {
          compact: { minWidth: '0px', maxWidth: '639px' },
          wide: {
            minWidth: '640px',
            maxWidth: '1199px',
            platforms: { apple: { minWidth: '800px', maxWidth: '1399px' } },
          },
        },
      },
    };
    contract.semantic['viewport-probe'] = {
      type: 'modes',
      value: {
        collection: 'viewport',
        valueType: 'color',
        values: { compact: '#111111', wide: '#222222' },
      },
    };

    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = presetFrom(result.files['sambl/preset.ts'] ?? '');
    const variable = '--colors-semantic-viewport-probe';
    expect(preset.conditions.extend.modeViewportWide).toBe('@media (min-width: 640px)');
    expect(preset.conditions.extend.maxViewportWide).toBe('@media (max-width: 1199px)');
    expect(preset.globalCss[':where(:root, :host)']?.[variable]).toBe('#111111');
    expect(
      preset.globalCss['@media (min-width: 0px)']?.[
        ':where(:root, :host):where(:not([data-platform], [data-platform] *))'
      ],
    ).toMatchObject({
      [variable]: '#111111',
    });
    const web = preset.globalCss['@media (min-width: 640px)'];
    expect(
      web?.[':where(:root, :host):where(:not([data-platform], [data-platform] *))'],
    ).toMatchObject({ [variable]: '#222222' });
    const apple = preset.globalCss['@media (min-width: 800px)'];
    expect(apple).toBeDefined();
    expect(JSON.stringify(apple)).toContain('data-platform=\\"apple\\"');
    expect(JSON.stringify(apple)).toContain(variable);
    expect(JSON.stringify(apple)).toContain('#222222');
    expect(result.files['sambl/style-system.ts']).toContain('"maxWide"');
    expect(result.files['sambl/style-types.ts']).toContain('"wide"');
    expect(result.files['sambl/style-system.ts']).not.toMatch(/maxViewportWide|modeViewportWide/);
    expect(result.files['sambl/style-types.ts']).not.toMatch(/maxViewportWide|modeViewportWide/);
    const serializedCss = JSON.stringify(preset.globalCss);
    expect(serializedCss.indexOf('"@media (min-width: 640px)"')).toBeLessThan(
      serializedCss.indexOf('"@media (min-width: 800px)"'),
    );
    const mediaKeys = Object.keys(preset.globalCss).filter((key) => key.startsWith('@media'));
    const maxWidths = mediaKeys
      .filter((key) => key.includes('max-width'))
      .map((key) => Number(key.match(/[\d.]+/)?.[0] ?? 0));
    const minWidths = mediaKeys
      .filter((key) => key.includes('min-width'))
      .map((key) => Number(key.match(/[\d.]+/)?.[0] ?? 0));
    expect(maxWidths).toEqual([...maxWidths].sort((left, right) => right - left));
    expect(minWidths).toEqual([...minWidths].sort((left, right) => left - right));
  });

  it('switches a non-default mode with only maxWidth through CSS variables', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.platform.role = 'platform';
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['wide', 'narrow'],
      media: { breakpoints: { narrow: { maxWidth: '599px' } } },
    };
    contract.semantic['max-only-probe'] = {
      type: 'modes',
      value: {
        collection: 'viewport',
        valueType: 'color',
        values: { wide: '#111111', narrow: '#EEEEEE' },
      },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = presetFrom(result.files['sambl/preset.ts'] ?? '');
    const variable = '--colors-semantic-max-only-probe';
    expect(preset.globalCss[':where(:root, :host)']?.[variable]).toBe('#111111');
    expect(
      preset.globalCss['@media (max-width: 599px)']?.[
        ':where(:root, :host):where(:not([data-platform], [data-platform] *))'
      ],
    ).toMatchObject({
      [variable]: '#EEEEEE',
    });
  });

  it('sorts mixed max and min conditions deterministically for the cascade', () => {
    const css = orderMediaCss({
      '@media (min-width: 800px)': { a: 1 },
      '@media (max-width: 600px)': { b: 1 },
      ':root': { c: 1 },
      '@media (min-width: 600px)': { d: 1 },
      '@media (max-width: 1200px)': { e: 1 },
    });
    expect(Object.keys(css)).toEqual([
      ':root',
      '@media (max-width: 1200px)',
      '@media (max-width: 600px)',
      '@media (min-width: 600px)',
      '@media (min-width: 800px)',
    ]);
  });
  it('scopes responsive CSS to the explicitly selected platform collection', () => {
    const contract = createDefaultTokenContract();
    delete contract.modeCollections.platform.role;
    delete contract.modeCollections['size-class'].role;
    contract.modeCollections.devices = { role: 'platform', modes: ['desktop', 'mobile'] };
    contract.modeCollections.viewport = {
      role: 'media',
      modes: ['small', 'wide'],
      media: {
        breakpoints: {
          small: { minWidth: 0 },
          wide: { minWidth: 900, platforms: { mobile: { minWidth: 600 } } },
        },
      },
    };
    contract.semantic['viewport-probe'] = {
      type: 'modes',
      value: {
        collection: 'viewport',
        valueType: 'color',
        values: { small: '#111111', wide: '#222222' },
      },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = presetFrom(result.files['sambl/preset.ts'] ?? '');
    expect(preset.conditions.extend.wide).toBe('@media (min-width: 900px)');
    const mobile = JSON.stringify(preset.globalCss['@media (min-width: 600px)']);
    expect(mobile).toContain('data-devices');
    expect(mobile).toContain('mobile');
    expect(mobile).not.toContain('data-platform');
  });
});
