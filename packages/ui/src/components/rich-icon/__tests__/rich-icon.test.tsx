// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { splitSurfaceProps } from '../internal/surface';
import { RichIcon } from '../rich-icon';

afterEach(cleanup);

describe('RichIcon paint layers', () => {
  it('keeps the outline outside the content mask and preserves the slotted root', () => {
    const rootRef = createRef<HTMLAnchorElement>();
    const childRef = createRef<HTMLAnchorElement>();
    render(
      <RichIcon.Root
        asChild
        ref={rootRef}
        shape="circle"
        style={{ backgroundColor: 'orange', stroke: 'purple', strokeWidth: 6 }}
      >
        <a ref={childRef} href="#details">
          <RichIcon.MaskedContent>Details</RichIcon.MaskedContent>
          <RichIcon.Stroke data-testid="outline" />
        </a>
      </RichIcon.Root>,
    );
    const root = screen.getByRole('link', { name: 'Details' });
    const surface = root.querySelector<HTMLElement>('[data-sambl-rich-icon-surface]');
    expect(rootRef.current).toBe(root);
    expect(childRef.current).toBe(root);
    expect(root.style.maskImage).toBe('');
    expect(root.style.backgroundColor).toBe('');
    expect(root.style.strokeWidth).toBe('');
    expect(screen.getByTestId('outline').style.strokeWidth).toBe('6');
    expect(screen.getByTestId('outline').style.stroke).toBe('purple');
    expect(surface?.style.backgroundColor).toBe('orange');
    expect(surface?.contains(screen.getByTestId('outline'))).toBe(false);
    expect(root.querySelectorAll('[data-sambl-rich-icon-surface]')).toHaveLength(1);
  });

  it('routes background and outline paint without leaking either into the graphic', () => {
    const split = splitSurfaceProps(
      {
        backgroundColor: { base: 'red', md: 'blue' },
        strokeWidth: { base: 2, md: 6 },
        md: { backgroundImage: 'url(image.png)', width: '48px' },
        style: { backgroundPosition: 'center', opacity: 0.8 },
      },
      ['md'],
    );
    expect(split.surface).toEqual({
      backgroundColor: { base: 'red', md: 'blue' },
      md: { backgroundImage: 'url(image.png)' },
      style: { backgroundPosition: 'center' },
    });
    expect(split.root).toEqual({
      md: { width: '48px' },
      style: { opacity: 0.8 },
    });
    expect(split.outline).toEqual({ strokeWidth: { base: 2, md: 6 } });
  });

  it('uses one custom path for the mask and outline without changing the supplied icon', () => {
    const shape = { path: 'M0 80V20Q0 0 20 0H80V60Q80 80 60 80Z' };
    render(
      <RichIcon.Root shape={shape} stroke="blue" strokeWidth={4}>
        <RichIcon.Graphic data-testid="graphic">+</RichIcon.Graphic>
        <RichIcon.Stroke data-testid="outline" style={{ opacity: 0.5 }} />
      </RichIcon.Root>,
    );
    const outline = screen.getByTestId('outline');
    const path = outline.querySelector('path');
    expect(path?.getAttribute('d')).toBe(shape.path);
    expect(path?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    expect(outline.style.opacity).toBe('0.5');
    expect(outline.parentElement?.style.getPropertyValue('--sambl-rich-icon-mask')).toContain(
      encodeURIComponent(shape.path),
    );
    expect(screen.getByTestId('graphic').getAttribute('stroke')).toBeNull();
  });
});
