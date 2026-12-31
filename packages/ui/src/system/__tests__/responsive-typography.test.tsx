// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from '../../components/button';
import { Typography, type TypographyProps } from '../../components/typography';
import { createSamblElement } from '../create-sambl-element';
import { SamblProvider } from '../sambl-provider';
import type { SamblSystem } from '../system.types';
import { resolveTypographyPreset, typographyStyleDefaults } from '../typography-props';

afterEach(cleanup);

const system: SamblSystem = {
  recipes: {},
  conditions: { md: [{ query: '@media (min-width: 600px)' }] },
  typography: { 'compact.300.default': 'sambl-type-compact' },
  typographyValues: {
    'compact.300.default': { fontSize: '12px', fontWeight: '400', lineHeight: '16px' },
    'semantic.header-xs.accent': { fontSize: '24px', fontWeight: '700', lineHeight: '28px' },
  },
};

const preset = { base: 'compact.300.default', md: 'semantic.header-xs.accent' } as const;

describe('responsive typography presets', () => {
  it('expands preset variables for declared conditions only', () => {
    expect(typographyStyleDefaults(preset, system)).toEqual({
      fontSize: { base: '12px', md: '24px' },
      fontWeight: { base: '400', md: '700' },
      lineHeight: { base: '16px', md: '28px' },
    });
    expect(
      typographyStyleDefaults(
        { base: 'compact.300.default', maxMd: 'semantic.header-xs.accent' },
        system,
      ),
    ).toEqual({
      fontSize: { base: '12px' },
      fontWeight: { base: '400' },
      lineHeight: { base: '16px' },
    });
    expect(
      resolveTypographyPreset(
        'compact.300.default',
        { md: { preset: 'semantic.header-xs.accent', fontWeight: '900' } },
        system,
      ),
    ).toEqual(preset);
  });

  it('applies responsive preset CSS and lets explicit style props override its conditions', () => {
    render(
      <SamblProvider system={system}>
        <Typography as="h2" preset={preset} fontSize={{ md: '32px' }}>
          Responsive heading
        </Typography>
        <Button.Root>
          <Button.Label
            preset="compact.300.default"
            md={{ preset: 'semantic.header-xs.accent', fontWeight: '900' }}
          >
            Responsive label
          </Button.Label>
        </Button.Root>
      </SamblProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Responsive heading' }).tagName).toBe('H2');
    const heading = screen.getByRole('heading', { name: 'Responsive heading' });
    const label = screen.getByText('Responsive label');
    expect(heading.className).toContain('sambl-style-');
    expect(label.className).toContain('sambl-style-');
    const css = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    const headingClass = heading.className.match(/sambl-style-[a-z0-9]+/)?.[0];
    const labelClass = label.className.match(/sambl-style-[a-z0-9]+/)?.[0];
    if (!headingClass || !labelClass) throw new Error('Missing generated style class');
    const headingCss = css.split('\n').find((rule) => rule.includes(headingClass));
    const labelCss = css.split('\n').find((rule) => rule.includes(labelClass));
    expect(css).toContain('font-size:12px');
    expect(headingCss).toContain('font-size:32px');
    expect(headingCss).not.toContain('font-size:24px');
    expect(labelCss).toContain('font-weight:900');
    expect(labelCss).not.toContain('font-weight:700');
    expect(labelCss).toContain('@media (min-width: 600px)');
  });

  it('keeps preset names contract-typed', () => {
    const valid: TypographyProps['preset'] = preset;
    expect(valid).toEqual(preset);
    // @ts-expect-error Unknown typography paths are not generated presets.
    const invalid: TypographyProps['preset'] = { md: 'not-a-preset' };
    expect(invalid).toEqual({ md: 'not-a-preset' });
  });

  it('applies preset and box defaults together and preserves the derived and caller priorities', () => {
    const Base = createSamblElement('div', {
      preset: 'compact.300.default',
      boxSize: 40,
      minBoxSize: 24,
      maxBoxSize: 64,
      minWidth: 18,
      maxHeight: 52,
      fontWeight: '600',
    });
    const Derived = createSamblElement(Base, {
      md: { preset: 'semantic.header-xs.accent', minBoxSize: 32, maxBoxSize: 80, fontSize: '26px' },
    });
    const markup = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Derived md={{ maxWidth: 72, minHeight: 36, fontWeight: '800' }} />
      </SamblProvider>,
    );
    for (const css of [
      'width:40px',
      'height:40px',
      'min-width:18px',
      'min-height:24px',
      'max-width:64px',
      'max-height:52px',
      'font-size:12px',
      'font-weight:600',
      'line-height:16px',
      '@media (min-width: 600px)',
      'min-width:32px',
      'min-height:36px',
      'max-width:72px',
      'max-height:80px',
      'font-size:26px',
      'font-weight:800',
      'line-height:28px',
    ])
      expect(markup).toContain(css);
    expect(markup).not.toMatch(/(?:preset|boxsize|md)=/i);
    expect(markup).not.toContain('font-size:24px');
    const overridden = renderToString(
      <SamblProvider system={system} resetCss={false}>
        <Derived minBoxSize={8} maxBoxSize={48} preset="compact.300.default" fontWeight="500" />
      </SamblProvider>,
    );
    expect(overridden).toContain('sambl-type-compact');
    expect(overridden).toContain('font-weight:500');
    expect(overridden).toContain('min-width:8px;min-height:8px');
    expect(overridden).toContain('max-width:48px;max-height:48px');
    expect(overridden).not.toContain('@media');
  });

  it('uses the active provider to resolve a factory preset, including a class-only system', () => {
    const Text = createSamblElement('div', {
      preset: 'text.250.default',
      boxSize: 40,
      minBoxSize: 24,
      maxBoxSize: 64,
    });
    const Derived = createSamblElement(Text, { maxWidth: 60 });
    const html = renderToString(
      <SamblProvider
        system={{ recipes: {}, typography: { 'text.250.default': 'project-text' } }}
        resetCss={false}
      >
        <Derived as="article">Content</Derived>
      </SamblProvider>,
    );
    expect(html).toContain('<article class="project-text ');
    expect(html).toContain('max-width:60px');
    expect(html).toContain('max-height:64px');
    expect(html).not.toMatch(/(?:preset|boxsize)=/i);
  });

  it('lets a caller preset replace inherited font defaults', () => {
    const Text = createSamblElement('span', { fontSize: '40px', fontWeight: '900' });
    const markup = renderToString(
      <SamblProvider system={system}>
        <Text preset="compact.300.default">Inherited text</Text>
      </SamblProvider>,
    );
    expect(markup).toContain('font-size:12px');
    expect(markup).toContain('font-weight:400');
    expect(markup).not.toContain('font-size:40px');
    expect(markup).not.toContain('font-weight:900');
  });
});
