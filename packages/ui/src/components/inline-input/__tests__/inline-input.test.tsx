// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, Fragment } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { InlineInput } from '../inline-input';
import { inlineMinimumScale, inlineScale } from '../internal/use-inline-sizing';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('uses the size-specific minimum before allowing multiline wrapping', () => {
  expect(inlineMinimumScale('400')).toBe(1);
  expect(inlineMinimumScale('500')).toBe(0.7);
  expect(inlineMinimumScale('600')).toBe(0.5);
  expect(inlineMinimumScale('900')).toBe(0.5);
  expect(inlineScale(400, 200, 0.5)).toBe(0.5);
  expect(inlineScale(400, 200, 0.7)).toBe(0.7);
  expect(inlineScale(100, 200, 0.5)).toBe(1);
});

it('resizes the native editor on text changes without adding the unit to its value', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: (text: string) => ({ width: text.length * 10 }),
  } as CanvasRenderingContext2D);
  const { container } = render(
    <div data-testid="container">
      <InlineInput.Root size="600" aria-label="Weight" defaultValue="1234567890">
        <InlineInput.AddonEnd>kg</InlineInput.AddonEnd>
      </InlineInput.Root>
    </div>,
  );
  const wrapper = screen.getByTestId('container');
  Object.defineProperty(wrapper, 'clientWidth', { configurable: true, value: 40 });
  const editor = screen.getByRole('textbox', { name: 'Weight' }) as HTMLTextAreaElement;
  fireEvent.input(editor, { target: { value: '1234567890' } });
  await Promise.resolve();
  expect(editor.style.getPropertyValue('--sambl-inline-scale')).toBe('0.5');
  expect(editor.value).toBe('1234567890');
  expect(container.querySelector('[data-sambl-inline-postfix]')?.textContent).toBe('kg');
  fireEvent.change(editor, { target: { value: '1' } });
  await Promise.resolve();
  expect(editor.style.getPropertyValue('--sambl-inline-scale')).toBe('1');
  expect(editor.value).toBe('1');
});

it('wraps with a one-row textarea by default and scales its text at size 500', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    measureText: (text: string) => ({ width: text.length * 10 }),
  } as CanvasRenderingContext2D);
  render(
    <div data-testid="container">
      <InlineInput.Root size="500" aria-label="Inline code" defaultValue="1234567890" />
    </div>,
  );
  Object.defineProperty(screen.getByTestId('container'), 'clientWidth', {
    configurable: true,
    value: 40,
  });
  const editor = screen.getByRole('textbox', { name: 'Inline code' });
  expect(editor).toBeInstanceOf(HTMLTextAreaElement);
  expect(editor.getAttribute('rows')).toBe('1');
  fireEvent.input(editor);
  await Promise.resolve();
  expect(editor.style.getPropertyValue('--sambl-inline-scale')).toBe('0.7');
});

it('forwards the textarea ref and change handler for ordinary editing', () => {
  const ref = createRef<HTMLTextAreaElement>();
  const onChange = vi.fn();
  render(<InlineInput.Root ref={ref} aria-label="Note" onChange={onChange} rows={2} />);
  const editor = screen.getByRole('textbox', { name: 'Note' });
  expect(ref.current).toBe(editor);
  expect(editor.getAttribute('rows')).toBe('2');
  fireEvent.change(editor, { target: { value: 'first\nsecond' } });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(ref.current?.value).toBe('first\nsecond');
});

it('keeps an explicit input override and its input ref', () => {
  const ref = createRef<HTMLInputElement>();
  render(<InlineInput.Root as="input" ref={ref} aria-label="Code" mask="AA-99" />);
  const editor = screen.getByRole('textbox', { name: 'Code' });
  expect(editor).toBeInstanceOf(HTMLInputElement);
  expect(ref.current).toBe(editor);
  fireEvent.change(editor, { target: { value: 'AB12' } });
  expect(ref.current?.value).toBe('AB-12');
});

it('puts an Intl unit into a generated postfix by default', () => {
  const { container } = render(
    <InlineInput.Root
      aria-label="Weight"
      mask={{ style: 'unit', unit: 'kilogram' }}
      defaultValue={0}
    />,
  );
  const editor = screen.getByRole('textbox', { name: 'Weight' }) as HTMLTextAreaElement;
  expect(editor.value).toBe('0');
  expect(container.querySelector('[data-sambl-inline-postfix]')?.textContent).toBe('kg');
  expect(container.querySelectorAll('[data-sambl-inline-postfix]')).toHaveLength(1);
});

it('includes the unit in an existing slot during server rendering', () => {
  const markup = renderToString(
    <InlineInput.Root
      aria-label="Weight"
      mask={{ style: 'unit', unit: 'kilogram' }}
      defaultValue={0}
    >
      <span>
        <InlineInput.AddonEnd data-testid="unit" />
      </span>
    </InlineInput.Root>,
  );
  expect(markup).toContain('data-testid="unit"');
  expect(markup).toContain('kg</span>');
});

it('uses existing affix slots, including fragments, and preserves their content and props', () => {
  const { container, rerender } = render(
    <InlineInput.Root aria-label="Length" mask={{ style: 'unit', unit: 'meter' }} defaultValue={1}>
      <Fragment key="slots">
        <InlineInput.AddonStart data-testid="prefix">about </InlineInput.AddonStart>
      </Fragment>
    </InlineInput.Root>,
  );
  expect(screen.getByTestId('prefix').textContent).toContain('about ');
  expect(screen.getByTestId('prefix').textContent).toContain('m');
  expect(container.querySelectorAll('[data-sambl-inline-prefix]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-sambl-inline-postfix]')).toHaveLength(0);
  rerender(
    <InlineInput.Root aria-label="Length" mask={{ style: 'unit', unit: 'meter' }} defaultValue={1}>
      <InlineInput.AddonStart data-testid="prefix">about </InlineInput.AddonStart>

      <InlineInput.AddonEnd data-testid="postfix"> total</InlineInput.AddonEnd>
    </InlineInput.Root>,
  );
  expect(screen.getByTestId('prefix').textContent).toBe('about ');
  expect(screen.getByTestId('postfix').textContent).toContain('m');
  expect(screen.getByTestId('postfix').textContent).toContain(' total');
  expect(container.querySelectorAll('[data-sambl-inline-postfix]')).toHaveLength(1);
});

it('moves nested fragment addons around the editor and styles the wrapper', () => {
  const { container } = render(
    <InlineInput.Root aria-label="Code" id="code" padding="8px" disabled readOnly>
      <Fragment key="outer">
        <Fragment key="inner">
          <InlineInput.AddonStart data-testid="prefix">#</InlineInput.AddonStart>
        </Fragment>
        <InlineInput.AddonEnd data-testid="postfix">end</InlineInput.AddonEnd>
      </Fragment>
    </InlineInput.Root>,
  );
  const editor = screen.getByRole('textbox', { name: 'Code' });
  const root = container.querySelector('[data-sambl-root="inline-input"]');
  expect(editor.getAttribute('id')).toBe('code');
  expect(editor.hasAttribute('padding')).toBe(false);
  expect(root?.className).toContain('sambl-style-');
  expect(root?.getAttribute('data-disabled')).toBe('');
  expect(root?.getAttribute('data-readonly')).toBe('');
  expect(root?.children[0]).toBe(screen.getByTestId('prefix'));
  expect(root?.children[1]).toBe(editor);
  expect(root?.children[2]).toBe(screen.getByTestId('postfix'));
});

it('avoids a second server-rendered unit behind a custom component', () => {
  const Unit = () => <InlineInput.AddonEnd data-testid="custom-unit" />;
  const markup = renderToString(
    <InlineInput.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={10}>
      <Unit />
    </InlineInput.Root>,
  );
  expect(markup.match(/data-sambl-inline-postfix/g)).toHaveLength(1);
  expect(markup).toContain('data-testid="custom-unit"');
  expect(markup).toContain('kg</span>');
});

it('retains the unit when the first of two mounted prefixes is removed', () => {
  const tree = (both: boolean) => (
    <InlineInput.Root mask={{ style: 'unit', unit: 'kilogram' }}>
      {both && <InlineInput.AddonStart />}
      <InlineInput.AddonStart />
    </InlineInput.Root>
  );
  const { container, rerender } = render(tree(true));
  expect(container.textContent).toBe('kg');
  rerender(tree(false));
  expect(container.querySelector('[data-sambl-inline-prefix]')?.textContent).toBe('kg');
  expect(container.querySelector('[data-sambl-inline-postfix]')).toBeNull();
});

it('reuses wrapped slots and preserves a single asChild element when the side changes', () => {
  const mask = { style: 'unit', unit: 'kilogram' } as const;
  const WrappedPrefix = () => (
    <InlineInput.AddonStart asChild>
      <strong data-testid="custom" />
    </InlineInput.AddonStart>
  );
  const { container, rerender } = render(
    <InlineInput.Root aria-label="Weight" mask={mask}>
      <WrappedPrefix />
    </InlineInput.Root>,
  );
  expect(screen.getByTestId('custom').textContent).toBe('kg');
  expect(container.querySelectorAll('[data-sambl-inline-prefix]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-sambl-inline-postfix]')).toHaveLength(0);
  rerender(
    <InlineInput.Root aria-label="Weight" mask={mask}>
      <span>
        <InlineInput.AddonEnd asChild>
          <strong data-testid="custom">kg</strong>
        </InlineInput.AddonEnd>
      </span>
    </InlineInput.Root>,
  );
  expect(container.querySelectorAll('[data-sambl-inline-postfix]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-sambl-inline-prefix]')).toHaveLength(0);
  expect(screen.getByTestId('custom').textContent).toBe('kg');
  rerender(<InlineInput.Root aria-label="Weight" mask={mask} />);
  expect(container.querySelector('[data-sambl-inline-postfix]')?.textContent).toBe('kg');
});

it('updates an existing unit slot on locale, value, placement, and reset', async () => {
  const mask = { style: 'unit', unit: 'hour', unitDisplay: 'long' } as const;
  const { rerender } = render(
    <form>
      <InlineInput.Root aria-label="Duration" mask={mask} symbolPlacement="end" defaultValue={1}>
        <InlineInput.AddonStart data-testid="prefix" />

        <InlineInput.AddonEnd data-testid="unit" />
      </InlineInput.Root>
    </form>,
  );
  const editor = screen.getByRole('textbox', { name: 'Duration' }) as HTMLTextAreaElement;
  expect(screen.getByTestId('unit').textContent).toBe('hour');
  fireEvent.change(editor, { target: { value: '0' } });
  expect(screen.getByTestId('unit').textContent).toBe('hours');
  rerender(
    <form>
      <InlineInput.Root
        aria-label="Duration"
        mask={mask}
        locale="fr-FR"
        symbolPlacement="start"
        defaultValue={1}
      >
        <InlineInput.AddonStart data-testid="prefix" />

        <InlineInput.AddonEnd data-testid="unit" />
      </InlineInput.Root>
    </form>,
  );
  expect(screen.getByTestId('unit').textContent).toBe('');
  expect(screen.getByTestId('prefix').textContent).toBe('heure');
  rerender(
    <form>
      <InlineInput.Root
        aria-label="Duration"
        mask={mask}
        locale="en-US"
        symbolPlacement="start"
        defaultValue={1}
      >
        <InlineInput.AddonStart data-testid="prefix" />

        <InlineInput.AddonEnd data-testid="unit" />
      </InlineInput.Root>
    </form>,
  );
  expect(screen.getByTestId('prefix').textContent).toBe('hours');
  await act(async () => {
    fireEvent.reset(editor.form ?? document.createElement('form'));
  });
  expect(editor.value).toBe('1');
  expect(screen.getByTestId('prefix').textContent).toBe('hour');
});
