// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Fragment } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CharacterCount } from '../../character-count';
import { Field } from '../../field';
import { Textarea } from '../textarea';

let resize: (() => void) | undefined;
let width = 200;

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLTextAreaElement) {
      return Math.max(1, this.value.split('\n').length) * 20;
    },
  });
  Object.defineProperty(HTMLTextAreaElement.prototype, 'clientWidth', {
    configurable: true,
    get() {
      return width;
    },
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resize = undefined;
  width = 200;
});

it('keeps native fixed rows and forwards its ref', () => {
  const ref = { current: null as HTMLTextAreaElement | null };
  render(<Textarea.Root ref={ref} rows={5} aria-label="Note" />);
  const textarea = screen.getByRole('textbox', { name: 'Note' });
  expect(textarea.getAttribute('rows')).toBe('5');
  expect(textarea.style.height).toBe('');
  expect(ref.current).toBe(textarea);
});

it('removes measured height when switching back to fixed rows', () => {
  const { rerender } = render(
    <Textarea.Root aria-label="Note" rows={1} maxRows={5} style={{ lineHeight: '20px' }} />,
  );
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' });
  expect(textarea.style.height).toBe('20px');
  rerender(<Textarea.Root aria-label="Note" rows={5} style={{ lineHeight: '20px' }} />);
  expect(textarea.style.height).toBe('');
  expect(textarea.style.overflowY).toBe('');
});

it('grows to maxRows, scrolls overflow, and shrinks on deletion or width change', () => {
  render(<Textarea.Root maxRows={5} aria-label="Note" style={{ lineHeight: '20px' }} />);
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' });
  expect(textarea.style.height).toBe('20px');
  fireEvent.input(textarea, { target: { value: 'a\nb\nc\nd\ne\nf' } });
  expect(textarea.style.height).toBe('100px');
  expect(textarea.style.overflowY).toBe('auto');
  fireEvent.input(textarea, { target: { value: 'a\nb' } });
  expect(textarea.style.height).toBe('40px');
  expect(textarea.style.overflowY).toBe('hidden');
  width = 120;
  textarea.value = 'a\nb\nc';
  resize?.();
  expect(textarea.style.height).toBe('60px');
});

it('updates for controlled values and inherits Field state and CharacterCount', () => {
  const view = (value: string) => (
    <Field.Root size="600" error={{ message: 'Too long' }}>
      <Field.Control>
        <Textarea.Root
          value={value}
          readOnly
          maxRows={5}
          maxLength={20}
          style={{ lineHeight: '20px' }}
        />
      </Field.Control>
      <CharacterCount />
    </Field.Root>
  );
  const { rerender } = render(view('a'));
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox');
  expect(textarea.style.height).toBe('20px');
  expect(textarea.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('status').textContent).toBe('1 / 20');
  rerender(view('a\nb\nc'));
  expect(textarea.style.height).toBe('60px');
  expect(screen.getByRole('status').textContent).toBe('5 / 20');
});

it('remeasures after a form reset', () => {
  let frame: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback;
    return 1;
  });
  render(
    <form aria-label="Details">
      <Textarea.Root
        defaultValue="a"
        maxRows={5}
        aria-label="Note"
        style={{ lineHeight: '20px' }}
      />
    </form>,
  );
  const textarea = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' });
  fireEvent.input(textarea, { target: { value: 'a\nb\nc' } });
  expect(textarea.style.height).toBe('60px');
  fireEvent.reset(screen.getByRole('form', { name: 'Details' }));
  textarea.value = 'a';
  frame?.(0);
  expect(textarea.style.height).toBe('20px');
});

it('keeps addons inside the field chrome while forwarding native editor props', () => {
  const onChange = vi.fn();
  render(
    <Textarea.Root
      size="500"
      invalid
      aria-label="Description"
      name="description"
      placeholder="Write a description"
      maxLength={40}
      onChange={onChange}
    >
      <Textarea.AddonStart>Start</Textarea.AddonStart>

      <Textarea.AddonEnd>End</Textarea.AddonEnd>
    </Textarea.Root>,
  );
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' });
  const root = editor.parentElement;
  expect(root?.getAttribute('data-sambl-root')).toBe('textarea');
  expect(root?.getAttribute('data-invalid')).toBe('');
  expect(editor.getAttribute('aria-invalid')).toBe('true');
  expect(editor.getAttribute('name')).toBe('description');
  expect(editor.getAttribute('placeholder')).toBe('Write a description');
  expect(editor.maxLength).toBe(40);
  expect(root?.querySelector('[data-sambl-addon="start"]')?.textContent).toBe('Start');
  expect(root?.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('End');
  fireEvent.change(editor, { target: { value: 'Updated' } });
  expect(onChange).toHaveBeenCalledOnce();
});

it('places nested fragment addons around the editor and applies layout props to chrome', () => {
  const { container } = render(
    <Textarea.Root aria-label="Note" id="note" padding="8px">
      <Fragment key="outer">
        <Fragment key="inner">
          <Textarea.AddonStart data-testid="start">Start</Textarea.AddonStart>
        </Fragment>
        <Textarea.AddonEnd data-testid="end">End</Textarea.AddonEnd>
      </Fragment>
    </Textarea.Root>,
  );
  const editor = screen.getByRole('textbox', { name: 'Note' });
  const root = container.querySelector('[data-sambl-root="textarea"]');
  expect(editor.getAttribute('id')).toBe('note');
  expect(editor.hasAttribute('padding')).toBe(false);
  expect(root?.className).toContain('sambl-style-');
  expect(root?.children[0]).toBe(screen.getByTestId('start'));
  expect(root?.children[1]).toBe(editor);
  expect(root?.children[2]).toBe(screen.getByTestId('end'));
});

it('propagates root aria-invalid to the accessible editor and wrapper', () => {
  render(<Textarea.Root aria-invalid="true" aria-label="Note" />);
  const editor = screen.getByRole('textbox', { name: 'Note' });
  expect(editor.getAttribute('aria-invalid')).toBe('true');
  expect(editor.parentElement?.hasAttribute('data-invalid')).toBe(true);
});

it('inherits disabled, read-only, and required state from the root', () => {
  render(<Textarea.Root disabled readOnly required aria-label="Description" />);
  const editor = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Description' });
  expect(editor.disabled).toBe(true);
  expect(editor.readOnly).toBe(true);
  expect(editor.required).toBe(true);
  expect(editor.parentElement?.getAttribute('data-disabled')).toBe('');
  expect(editor.parentElement?.getAttribute('data-readonly')).toBe('');
});
