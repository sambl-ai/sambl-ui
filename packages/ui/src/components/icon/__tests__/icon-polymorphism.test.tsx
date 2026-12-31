// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { RichIcon } from '../../rich-icon';
import { Icon } from '../icon';

afterEach(cleanup);

describe('Icon polymorphism', () => {
  it('keeps intrinsic SVG dimensions and a visible title node', () => {
    render(
      <Icon size={24} title="Search" viewBox="0 0 24 24">
        <path d="M2 2h20" />
      </Icon>,
    );
    const icon = screen.getByRole('img', { name: 'Search' });
    expect(icon.getAttribute('width')).toBe('24');
    expect(icon.getAttribute('height')).toBe('24');
    expect(icon.querySelector('title')?.textContent).toBe('Search');
    expect(icon.querySelector('path')).toBeTruthy();
  });

  it('leaves the RichIcon 900 child size to its recipe when no Icon size is explicit', () => {
    render(
      <RichIcon.Root size="900">
        <RichIcon.Graphic>
          <Icon viewBox="0 0 24 24" data-testid="rich-child">
            <path d="M4 4h16v16H4z" />
          </Icon>
        </RichIcon.Graphic>
      </RichIcon.Root>,
    );
    const child = screen.getByTestId('rich-child');
    expect(child.getAttribute('width')).toBe('1em');
    expect(child.getAttribute('height')).toBe('1em');
    expect(child.getAttribute('class') ?? '').not.toContain('sambl-style-');
  });

  it('slots exactly one SVG child, merges refs, and names it without adding a title sibling', () => {
    const rootRef = createRef<SVGSVGElement>();
    const childRef = createRef<SVGSVGElement>();
    render(
      <Icon asChild size={32} title="Close" ref={rootRef}>
        <svg viewBox="0 0 24 24" ref={childRef} data-testid="slotted-svg" aria-label="Close">
          <path d="M4 4l16 16" />
        </svg>
      </Icon>,
    );
    const icon = screen.getByTestId('slotted-svg');
    expect(rootRef.current).toBe(icon);
    expect(childRef.current).toBe(icon);
    expect(icon.getAttribute('width')).toBe('32');
    expect(icon.getAttribute('height')).toBe('32');
    expect(icon.getAttribute('aria-label')).toBe('Close');
    expect(icon.querySelector('title')).toBeNull();
    expect(icon.querySelector('path')).toBeTruthy();
  });

  it('types and renders a native anchor without hiding its link semantics', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Icon as="a" href="#icon-link" title="Visit" ref={ref}>
        Visit
      </Icon>,
    );
    const link = screen.getByRole('link', { name: 'Visit' });
    expect(ref.current).toBe(link);
    expect(link.getAttribute('href')).toBe('#icon-link');
    expect(link.getAttribute('aria-hidden')).toBeNull();
    expect(link.querySelector('title')).toBeNull();
  });
});
