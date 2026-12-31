// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, Fragment } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { Field } from '../../field';
import { Input } from '../input';

afterEach(cleanup);

it('places addons from nested fragments around the editor and keeps native props on it', () => {
  const ref = createRef<HTMLInputElement>();
  const { container } = render(
    <Input.Root
      ref={ref}
      id="amount"
      data-testid="amount-editor"
      aria-label="Amount"
      placeholder="Amount"
      disabled
      readOnly
      padding="8px"
      style={{ textTransform: 'uppercase' }}
    >
      <Fragment key="outer">
        <Fragment key="inner">
          <Input.AddonStart data-testid="start">$</Input.AddonStart>
        </Fragment>
        <Input.AddonEnd data-testid="end">USD</Input.AddonEnd>
      </Fragment>
    </Input.Root>,
  );
  const editor = screen.getByTestId('amount-editor');
  const root = container.querySelector('[data-sambl-root="input"]');
  expect(ref.current).toBe(editor);
  expect(editor.getAttribute('id')).toBe('amount');
  expect(editor.getAttribute('placeholder')).toBe('Amount');
  expect(editor.hasAttribute('padding')).toBe(false);
  expect((editor as HTMLInputElement).style.textTransform).toBe('uppercase');
  expect(root?.hasAttribute('style')).toBe(false);
  expect(root?.getAttribute('data-disabled')).toBe('');
  expect(root?.getAttribute('data-readonly')).toBe('');
  expect(root?.className).toContain('sambl-style-');
  expect(root?.children[0]).toBe(screen.getByTestId('start'));
  expect(root?.children[1]).toBe(editor);
  expect(root?.children[2]).toBe(screen.getByTestId('end'));
});

it('keeps the native editor when JavaScript passes asChild to Root', () => {
  const { container } = render(
    <Input.Root {...({ asChild: true } as object)} aria-label="Name" placeholder="Name" />,
  );
  expect(screen.getByRole('textbox', { name: 'Name' }).getAttribute('placeholder')).toBe('Name');
  expect(container.querySelector('[data-sambl-root="input"]')).toBeTruthy();
});

it('keeps automatic units and currency symbols adjacent to the editor', () => {
  const view = (style: 'unit' | 'currency', side: 'start' | 'end') => (
    <Field.Root>
      <Field.Control>
        <Input.Root
          loading
          loadingIndicator={<span>Loading</span>}
          aria-label="Amount"
          mask={
            style === 'unit'
              ? { style: 'unit', unit: 'kilogram' }
              : { style: 'currency', currency: 'USD' }
          }
          symbolPlacement={side}
          defaultValue={2}
        />
      </Field.Control>
    </Field.Root>
  );
  const { container, rerender } = render(view('unit', 'start'));
  for (const style of ['unit', 'currency'] as const) {
    for (const side of ['start', 'end'] as const) {
      rerender(view(style, side));
      const editor = screen.getByRole<HTMLInputElement>('textbox', { name: 'Amount' });
      const root = container.querySelector('[data-sambl-root="input"]');
      const addon = root?.querySelector(`[data-sambl-addon="${side}"]`);
      expect(root?.querySelector('[data-sambl-input-content]')).toBeNull();
      expect(addon?.parentElement).toBe(root);
      expect(editor.parentElement).toBe(root);
      expect(side === 'start' ? addon?.nextElementSibling : editor.nextElementSibling).toBe(
        side === 'start' ? editor : addon,
      );
      expect(root?.querySelector('[data-sambl-input-loader]')).toBeTruthy();
    }
  }
});

it('keeps an automatic unit next to the editor', () => {
  const { container } = render(
    <Input.Root
      aria-label="Mass"
      mask={{ style: 'unit', unit: 'kilogram' }}
      symbolPlacement="start"
      defaultValue={2}
    >
      <Input.AddonEnd>total</Input.AddonEnd>
    </Input.Root>,
  );
  const root = container.querySelector('[data-sambl-root="input"]');
  const editor = screen.getByRole('textbox', { name: 'Mass' });
  const unit = root?.querySelector('[data-sambl-auto-unit]');
  expect(unit?.nextElementSibling).toBe(editor);
  expect(editor.parentElement).toBe(root);
  expect(root?.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('total');
});

it('routes a currency symbol to the chosen addon and keeps the editable value numeric', () => {
  const view = (placement?: 'start' | 'end' | 'inline') => (
    <Input.Root
      aria-label="Price"
      mask={{ style: 'currency', currency: 'USD', currencyDisplay: 'symbol' }}
      symbolPlacement={placement}
      defaultValue={2}
    >
      <Input.AddonStart>
        {({ intlUnit, symbolPlacement }) => (symbolPlacement === 'start' ? intlUnit : null)}
      </Input.AddonStart>

      <Input.AddonEnd>
        {({ intlUnit, symbolPlacement }) => (symbolPlacement === 'end' ? intlUnit : null)}
      </Input.AddonEnd>
    </Input.Root>
  );
  const { container, rerender } = render(view());
  const editor = screen.getByRole<HTMLInputElement>('textbox', { name: 'Price' });
  expect(editor.value).toBe('2.00');
  expect(container.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('$');
  rerender(view('start'));
  expect(container.querySelector('[data-sambl-addon="start"]')?.textContent).toBe('$');
  rerender(view('inline'));
  expect(editor.value).toContain('$');
  expect(container.querySelector('[data-sambl-addon]')).toBeNull();
});

it('places a unit in the sole callback addon and updates it with input', () => {
  render(
    <Input.Root
      aria-label="Duration"
      mask={{ style: 'unit', unit: 'hour', unitDisplay: 'long' }}
      defaultValue={1}
    >
      <Input.AddonStart>
        {({ intlUnit }) => <button type="button">Unit: {intlUnit}</button>}
      </Input.AddonStart>
    </Input.Root>,
  );
  const editor = screen.getByRole<HTMLInputElement>('textbox', { name: 'Duration' });
  expect(editor.value).toBe('1');
  expect(screen.getByRole('button').textContent).toBe('Unit: hour');
  fireEvent.change(editor, { target: { value: '2' } });
  expect(screen.getByRole('button').textContent).toBe('Unit: hours');
});

it('prefers the sole callback in auto mode and respects explicit placement', () => {
  const { rerender } = render(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} value={2}>
      <Input.AddonStart>
        {({ intlUnit }) => <button type="button">{intlUnit}</button>}
      </Input.AddonStart>

      <Input.AddonEnd>total</Input.AddonEnd>
    </Input.Root>,
  );
  expect(screen.getByRole('button').textContent).toBe('kg');
  expect(document.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('total');
  rerender(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} symbolPlacement="end" value={2}>
      <Input.AddonStart>
        {({ intlUnit }) => <button type="button">{intlUnit}</button>}
      </Input.AddonStart>

      <Input.AddonEnd>total</Input.AddonEnd>
    </Input.Root>,
  );
  expect(document.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('totalkg');
});

it('server renders the unit inside a callback addon', () => {
  const markup = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Input.AddonEnd>{({ intlUnit }) => <button type="button">{intlUnit}</button>}</Input.AddonEnd>
    </Input.Root>,
  );
  expect(markup).toContain('<button type="button">kg</button>');
  expect(markup.match(/data-sambl-addon="end"/g)).toHaveLength(1);
});

it('preserves a wrapped callback button on the server without an extra fallback', () => {
  const Wrapped = () => (
    <Input.AddonEnd>{({ intlUnit }) => <button type="button">{intlUnit}</button>}</Input.AddonEnd>
  );
  const markup = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <span>
        <Wrapped />
      </span>
    </Input.Root>,
  );
  expect(markup).toContain('<button type="button">kg</button>');
  expect(markup.match(/kg/g)).toHaveLength(1);
});

it('adds the fallback when a custom component renders no addon', () => {
  const Decoration = () => <span>Gross</span>;
  const { container } = render(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Decoration />
    </Input.Root>,
  );
  expect(container.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('kg');
});

it('preserves the explicit unit during SSR alongside a custom decoration', () => {
  const Decoration = () => <span>Gross</span>;
  const markup = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Decoration />

      <Input.AddonEnd />
    </Input.Root>,
  );
  expect(markup.match(/kg/g)).toHaveLength(1);
});

it('keeps an automatic unit when an opaque child has no addon', () => {
  const { container } = render(
    <Input.Root aria-label="Mass" mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Field.ClearTrigger>Clear</Field.ClearTrigger>
    </Input.Root>,
  );
  expect(container.querySelectorAll('[data-sambl-addon="end"]')).toHaveLength(1);
  expect(container.querySelector('[data-sambl-addon="end"]')?.textContent).toBe('kg');
  const markup = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Field.ClearTrigger>Clear</Field.ClearTrigger>
    </Input.Root>,
  );
  expect(markup).toContain('data-sambl-auto-unit=""');
});

it('passes the unit to both callbacks with inline placement', () => {
  render(
    <Input.Root
      aria-label="Mass"
      mask={{ style: 'unit', unit: 'kilogram' }}
      symbolPlacement="inline"
      defaultValue={2}
    >
      <Input.AddonStart>
        {({ intlUnit }) => <span data-testid="start">{intlUnit}</span>}
      </Input.AddonStart>

      <Input.AddonEnd>{({ intlUnit }) => <span data-testid="end">{intlUnit}</span>}</Input.AddonEnd>
    </Input.Root>,
  );
  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Mass' }).value).toContain('kg');
  expect(screen.getByTestId('start').textContent).toBe('kg');
  expect(screen.getByTestId('end').textContent).toBe('kg');
});

it('shows a single unit during SSR with a static decoration or a nested unit label', () => {
  const decorated = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <span>Gross</span>
    </Input.Root>,
  );
  expect(decorated).toContain('data-sambl-auto-unit=""');
  expect(decorated.match(/kg/g)).toHaveLength(1);
  const labeled = renderToString(
    <Input.Root mask={{ style: 'unit', unit: 'kilogram' }} defaultValue={2}>
      <Input.AddonEnd>
        <strong>kg</strong>
      </Input.AddonEnd>
    </Input.Root>,
  );
  expect(labeled).toContain('<strong>kg</strong>');
  expect(labeled.match(/kg/g)).toHaveLength(1);
});
