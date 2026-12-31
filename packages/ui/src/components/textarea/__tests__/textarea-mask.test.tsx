// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { Textarea } from '../textarea';

afterEach(cleanup);

it('places a currency in AddonEnd and supports native Intl currency display', () => {
  render(
    <Textarea.Root
      aria-label="Budget"
      mask={{ style: 'currency', currency: 'EUR', currencyDisplay: 'code' }}
      defaultValue={2}
    >
      <Textarea.AddonEnd />
    </Textarea.Root>,
  );
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Budget' }).value).toBe('2.00');
  expect(document.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('EUR');
});

it('formats a unit textarea while preserving props, ref, events, autosize, and reset', async () => {
  const ref = createRef<HTMLTextAreaElement>();
  const onChange = vi.fn();
  const onInput = vi.fn();
  render(
    <form aria-label="Length form">
      <Textarea.Root
        ref={ref}
        name="length"
        aria-label="Length"
        mask={{ style: 'unit', unit: 'meter' }}
        defaultValue={2}
        autoResize
        style={{ lineHeight: '20px' }}
        onChange={onChange}
        onInput={onInput}
      >
        <Textarea.AddonEnd>
          {({ intlUnit }) => <button type="button">{intlUnit}</button>}
        </Textarea.AddonEnd>
      </Textarea.Root>
    </form>,
  );
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Length' });
  expect(ref.current).toBe(editor);
  expect(editor.name).toBe('length');
  expect(editor.value).toBe('2');
  expect(screen.getByRole('button').textContent).toBe('m');
  fireEvent.input(editor, { target: { value: '3' } });
  fireEvent.change(editor, { target: { value: '3' } });
  expect(onInput).toHaveBeenCalled();
  expect(onChange).toHaveBeenCalled();
  expect(editor.style.height).not.toBe('');
  await act(async () => fireEvent.reset(screen.getByRole('form', { name: 'Length form' })));
  expect(editor.value).toBe('2');
});
