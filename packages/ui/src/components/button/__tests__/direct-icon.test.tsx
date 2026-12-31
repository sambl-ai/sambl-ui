// @vitest-environment jsdom

import { cleanup, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Button, Icon, type IconProps } from '../../../index';
import { renderWithDesign } from '../../../system/__tests__/test-design-provider';

afterEach(cleanup);

const Glyph = (props: IconProps) => (
  <Icon viewBox="0 0 16 16" {...props}>
    <path d="M2 8h12" />
  </Icon>
);

it('slots one SVG by default and applies the same recipe to a component passed as a prop', () => {
  const childRef = createRef<SVGSVGElement>();
  const slotRef = createRef<SVGSVGElement>();
  renderWithDesign(
    <Button.Root size="700">
      <Button.Icon ref={slotRef} className="start">
        <Glyph ref={childRef} className="glyph" />
      </Button.Icon>
      <Button.Label>Save</Button.Label>
      <Button.Icon as={Glyph} className="end" />
    </Button.Root>,
  );
  const root = screen.getByRole('button', { name: 'Save' });
  const icons = root.querySelectorAll('.button__content > svg.button__icon');
  expect(icons).toHaveLength(2);
  expect(root.querySelectorAll('svg')).toHaveLength(2);
  expect(icons[0].classList.contains('start')).toBe(true);
  expect(icons[0].classList.contains('glyph')).toBe(true);
  expect(icons[1].classList.contains('end')).toBe(true);
  expect(childRef.current).toBe(icons[0]);
  expect(slotRef.current).toBe(icons[0]);
  for (const icon of icons) {
    expect(icon.classList.contains('button__icon--size_700')).toBe(true);
    expect(icon.getAttribute('viewBox')).toBe('0 0 16 16');
    expect(icon.querySelector('path')).toBeTruthy();
  }
  expect(root.querySelectorAll('.button__compensation')).toHaveLength(2);
});

it('accepts native SVG, an explicit graphic size, and custom paths via Icon props', () => {
  const { container } = renderWithDesign(
    <>
      <Button.Root aria-label="Minus">
        <Button.Icon size={12}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M1 6h10" />
          </svg>
        </Button.Icon>
      </Button.Root>
      <Button.Root aria-label="Add">
        <Button.Icon viewBox="0 0 24 24" title="Add">
          <path d="M2 12h20M12 2v20" />
        </Button.Icon>
      </Button.Root>
    </>,
  );
  const icons = container.querySelectorAll('.button__content > svg.button__icon');
  expect(icons).toHaveLength(2);
  expect(icons[0].getAttribute('viewBox')).toBe('0 0 12 12');
  expect(icons[0].getAttribute('class')).toContain('sambl-style-');
  expect(icons[1].querySelector('title')?.textContent).toBe('Add');
  expect(icons[1].querySelector('path')?.getAttribute('d')).toBe('M2 12h20M12 2v20');
  expect(container.querySelector('.button__compensation')).toBeNull();
});
