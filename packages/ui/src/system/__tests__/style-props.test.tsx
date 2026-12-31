// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button } from '../../components/button';
import { defaultSystem } from '../../generated/system';
import { createSamblElement } from '../create-sambl-element';
import { SamblProvider } from '../sambl-provider';
import { splitStyleProps } from '../style-props';
import type { SamblSystem } from '../system.types';

const system: SamblSystem = {
  recipes: {},
  styleTokens: {
    spacing: { '300': 'var(--spacing-core-space-300)' },
    sizes: { '300': 'var(--sizes-core-size-300)' },
  },
  conditions: {
    xl: [{ query: '@media (min-width: 1200px)' }],
    sm: [{ query: '@media (min-width: 360px)' }],
    maxSm: [{ query: '@media (max-width: 599px)' }],
  },
};

describe('contract style props', () => {
  it('recognizes a complete family name, its suffixes and vendor-prefixed CSS without swallowing native props', () => {
    const result = splitStyleProps(
      {
        border: '0',
        borderTop: '2px solid',
        WebkitUserSelect: 'none',
        id: 'field',
        borderId: 'native',
      },
      system,
    );
    expect(result.css).toContain('border:0');
    expect(result.css).toContain('border-top:2px solid');
    expect(result.css).toContain('-webkit-user-select:none');
    expect(result.native).toMatchObject({ id: 'field', borderId: 'native' });
  });
  it('resolves spacing and dimensions separately and keeps native props out of CSS', () => {
    const result = splitStyleProps(
      { marginBlockStart: '300', width: '300', padding: '20px', id: 'probe', onClick: () => {} },
      system,
    );
    expect(result.css).toContain('margin-block-start:var(--spacing-core-space-300)');
    expect(result.css).toContain('width:var(--sizes-core-size-300)');
    expect(result.css).toContain('padding:20px');
    expect(result.native).toMatchObject({ id: 'probe' });
    expect(result.native).not.toHaveProperty('padding');
    expect(result.tokenCategories).toEqual(['sizes', 'spacing']);
  });

  it('emits responsive queries in ascending min-width order independently of JSX key order', () => {
    const result = splitStyleProps({ padding: { xl: '20px', base: '1px', sm: '300' } }, system);
    expect(result.css.indexOf('min-width: 360px')).toBeLessThan(
      result.css.indexOf('min-width: 1200px'),
    );
    expect(result.css).toContain('padding:1px');
    expect(result.css).toContain('padding:20px');
  });

  it('expands boxSize using size tokens, zero, CSS lengths and responsive conditions', () => {
    const result = splitStyleProps(
      { boxSize: { base: 0, sm: '300', xl: '50%' }, md: { boxSize: '2rem' }, id: 'square' },
      {
        ...system,
        conditions: { ...system.conditions, md: [{ query: '@media (min-width: 800px)' }] },
      },
    );
    expect(result.css).toContain('width:0;height:0');
    expect(result.css).toContain(
      'width:var(--sizes-core-size-300);height:var(--sizes-core-size-300)',
    );
    expect(result.css).toContain('width:2rem;height:2rem');
    expect(result.css).toContain('width:50%;height:50%');
    expect(result.native).toEqual({ id: 'square' });
    expect(result.tokenCategories).toEqual(['sizes']);
  });

  it('lets width and height override boxSize on their own side at the same breakpoint', () => {
    const result = splitStyleProps(
      {
        width: { base: 80, sm: 100 },
        sm: { height: 120, boxSize: 40 },
        boxSize: { base: 20, sm: 30 },
        height: 60,
      },
      system,
    );
    expect(result.css).toMatch(/\.sambl-style-\w+\{width:80px;height:60px\}/);
    expect(result.css).toContain('width:100px;height:120px');
    expect(result.css).not.toContain('width:30px');
    expect(result.css).not.toContain('height:40px');
  });

  it('uses grouped boxSize for its condition over the property value map', () => {
    const result = splitStyleProps({ boxSize: { base: 10, sm: 20 }, sm: { boxSize: 30 } }, system);
    expect(result.css).toMatch(/\.sambl-style-\w+\{width:10px;height:10px\}/);
    expect(result.css).toContain('width:30px;height:30px');
    expect(result.css).not.toContain('20px');
  });

  it('expands box constraints independently and gives each explicit side priority per condition', () => {
    const result = splitStyleProps(
      {
        minHeight: { sm: 14 },
        minBoxSize: { base: 0, sm: 12, xl: '2rem' },
        maxBoxSize: { base: '100%', sm: 64 },
        sm: { minBoxSize: '300', maxWidth: 48 },
        maxHeight: 'calc(100% - 1rem)',
        id: 'constrained',
      },
      system,
    );
    expect(result.css).toContain(
      'min-height:0;min-width:0;max-height:calc(100% - 1rem);max-width:100%',
    );
    expect(result.css).toContain(
      'min-height:14px;min-width:var(--sizes-core-size-300);max-height:64px;max-width:48px',
    );
    expect(result.css).toContain('min-height:2rem;min-width:2rem');
    expect(result.native).toEqual({ id: 'constrained' });
    expect(result.tokenCategories).toEqual(['sizes']);
  });

  it('recognizes constraints supplied only in project media groups', () => {
    const result = splitStyleProps(
      { desktop: { minBoxSize: 16, maxBoxSize: '300', maxHeight: 40 } },
      { ...system, conditions: { desktop: [{ query: '@media (min-width: 960px)' }] } },
    );
    expect(result.css).toContain('@media (min-width: 960px)');
    expect(result.css).toContain(
      'min-width:16px;min-height:16px;max-width:var(--sizes-core-size-300);max-height:40px',
    );
    expect(result.native).toEqual({});
  });

  it('preserves ordinary dimension declaration order without boxSize', () => {
    const result = splitStyleProps({ width: 20, inlineSize: 30, height: 40 }, system);
    expect(result.css).toMatch(/\{width:20px;inline-size:30px;height:40px\}/);
  });

  it('supports DOM refs and applies styles to nested component parts without leaking attributes', () => {
    const ref = createRef<HTMLDivElement>();
    const Element = createSamblElement('div');
    render(
      <SamblProvider system={system}>
        <Element ref={ref} data-testid="element" paddingInline="300" />
        <Button.Root marginBlockStart="300">
          <Button.Label paddingBlock="20px">Label</Button.Label>
        </Button.Root>
      </SamblProvider>,
    );
    expect(ref.current).toBe(screen.getByTestId('element'));
    expect(ref.current?.hasAttribute('paddingInline')).toBe(false);
    expect(screen.getByText('Label').className).toContain('sambl-style-');
    expect(document.head.textContent).toContain('padding-block:20px');
  });

  it('keeps native and recipe size props while consuming boxSize', () => {
    const Element = createSamblElement('input');
    render(
      <SamblProvider system={{ ...system, recipes: defaultSystem.recipes }}>
        <Element aria-label="Native size" size={5} boxSize={24} />
        <Button.Root size="400" boxSize="300">
          Recipe size
        </Button.Root>
      </SamblProvider>,
    );
    const input = screen.getByRole('textbox', { name: 'Native size' });
    const button = screen.getByRole('button', { name: 'Recipe size' });
    expect(input.getAttribute('size')).toBe('5');
    expect(input.hasAttribute('boxsize')).toBe(false);
    expect(button.hasAttribute('boxsize')).toBe(false);
    expect(button.className).toContain('button__root--size_400');
    expect(document.head.textContent).toContain('width:var(--sizes-core-size-300)');
  });

  it('consumes boxSize on slotted and custom elements', () => {
    const Element = createSamblElement('div');
    render(
      <SamblProvider system={system}>
        <Element asChild boxSize={20} minBoxSize={0} maxBoxSize={40}>
          <span data-testid="slotted">Slot</span>
        </Element>
        <Element
          as={'x-square' as 'div'}
          boxSize={30}
          minBoxSize={{ sm: 12 }}
          maxBoxSize="100%"
          data-testid="custom"
        />
      </SamblProvider>,
    );
    for (const id of ['slotted', 'custom']) {
      expect(screen.getByTestId(id).matches('[boxsize], [minboxsize], [maxboxsize]')).toBe(false);
    }
    expect(document.head.textContent).toContain('min-width:12px;min-height:12px');
    expect(document.head.textContent).toContain('max-width:100%;max-height:100%');
    expect(document.head.textContent).toContain('width:30px;height:30px');
  });

  it('renders responsive CSS on the server without reading the DOM', () => {
    const Element = createSamblElement('div');
    const markup = renderToString(
      <SamblProvider system={system}>
        <Element marginBlockStart={{ sm: '300', xl: '20px' }}>Content</Element>
      </SamblProvider>,
    );
    expect(markup).toContain('@media (min-width: 1200px)');
    expect(markup).toContain('var(--spacing-core-space-300)');
    expect(markup).not.toContain('marginBlockStart=');
  });
});
