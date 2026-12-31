// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { createSamblElement } from '../index';
import { MaskControl } from '../input-mask';

afterEach(cleanup);

const editor = createSamblElement('input');
const addon = createSamblElement('span');

it('waits for client measurements before showing a server-rendered hint', () => {
  const markup = renderToString(
    <MaskControl
      editor={editor}
      start={addon}
      end={addon}
      mask="9999.99.9999"
      defaultValue="55"
      showMask
      style={{ textAlign: 'right', direction: 'rtl' }}
    />,
  );
  const server = document.createElement('div');
  server.innerHTML = markup;
  const guide = server.querySelector<HTMLElement>('[data-sambl-mask-guide]');
  expect(guide?.style.visibility).toBe('hidden');
  expect(guide?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('99.99.9999');
  expect(server.querySelector('input')?.value).toBe('55');
});

it.each([
  ['right', 'rtl'],
  ['center', 'ltr'],
  ['start', 'rtl'],
] as const)(
  'preserves native %s/%s alignment during and after a partial mask',
  (textAlign, direction) => {
    const props = {
      editor,
      start: addon,
      end: addon,
      'aria-label': 'Code',
      mask: 'AA-9999',
      defaultValue: 'AB',
      style: { textAlign, direction },
    };
    const { rerender } = render(<MaskControl {...props} showMask />);
    const input = screen.getByRole('textbox', { name: 'Code' }) as HTMLInputElement;
    expect(input.style.textAlign).toBe(textAlign);
    expect(input.style.direction).toBe(direction);
    expect(input.parentElement?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('-9999');

    fireEvent.change(input, { target: { value: 'AB1234' } });
    expect(input.style.textAlign).toBe(textAlign);
    expect(input.style.direction).toBe(direction);
    expect(input.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();

    rerender(<MaskControl {...props} showMask={false} />);
    expect(input.style.textAlign).toBe(textAlign);
    expect(input.style.direction).toBe(direction);
  },
);
