// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field, InlineInput, Input, Textarea } from '../../index';
import { createSamblElement } from '../index';
import { MaskControl } from '../input-mask';
import { formatMaskedValue, formatMaskGuide, parseLocalizedNumber } from '../input-mask.utils';

afterEach(cleanup);

describe('input masks', () => {
  it('keeps ordinary editors native without mask and never emits mask as CSS', () => {
    const view = (mask?: string) => (
      <>
        <Input.Root aria-label="Code" mask={mask} defaultValue="AB12" />
        <InlineInput.Root aria-label="Inline" mask={mask} defaultValue="AB12" />
      </>
    );
    const { rerender } = render(view());
    for (const node of screen.getAllByRole('textbox')) {
      expect((node as HTMLInputElement).value).toBe('AB12');
      expect(node.hasAttribute('mask')).toBe(false);
    }
    rerender(view('AA-99'));
    for (const node of screen.getAllByRole('textbox')) {
      expect((node as HTMLInputElement).value).toBe('AB-12');
      expect(node.hasAttribute('mask')).toBe(false);
    }
  });

  it('formats digits, letters, alphanumeric values, and escaped literals', () => {
    expect(formatMaskedValue('12092026', '99/99/9999')).toBe('12/09/2026');
    expect(formatMaskedValue('AB12', 'AA-**')).toBe('AB-12');
    expect(formatMaskedValue('A7', '\\A*9')).toBe('A7');
    expect(formatMaskedValue('12', '99/99')).toBe('12');
    expect(formatMaskedValue('АБ1234', 'AA-9999')).toBe('АБ-1234');
    expect(formatMaskedValue('😀Ж7', 'A9')).toBe('Ж7');
    expect(formatMaskedValue('A1Б2', 'AA-99')).toBe('AБ-2');
    expect(formatMaskedValue('AB12x34', 'AA-9999')).toBe('AB-1234');
    expect(formatMaskedValue('A#12', 'A#99')).toBe('A#12');
    expect(formatMaskedValue('A91', 'A\\99')).toBe('A91');
    expect(formatMaskedValue('A1', 'A\\A9')).toBe('AA1');
    expect(formatMaskedValue('A1', 'A\\\\9')).toBe('A\\1');
  });

  it('builds remaining guide slots from Unicode values and escaped literals', () => {
    expect(formatMaskGuide('', 'AA-9999')).toBe('AA-9999');
    expect(formatMaskGuide('AB', 'AA-9999')).toBe('-9999');
    expect(formatMaskGuide('АБ-12', 'AA-9999')).toBe('99');
    expect(formatMaskGuide('Ж', 'A\\A9')).toBe('A9');
    expect(formatMaskGuide('ЖA2', 'A\\A9')).toBe('');
    expect(formatMaskGuide('A', 'A\\\\9')).toBe('\\9');
    expect(formatMaskGuide('', 'AA-**')).toBe('AA-**');
    expect(formatMaskGuide('AB-7', 'AA-**')).toBe('*');
    expect(formatMaskGuide('55', '9999.99.9999')).toBe('99.99.9999');
  });

  it('shows only the unfilled pattern without changing native values or form data', () => {
    render(
      <form>
        <Input.Root aria-label="Code" name="code" mask="AA-9999" showMask defaultValue="AB" />
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Code' }) as HTMLInputElement;
    const guide = input.parentElement?.querySelector('[data-sambl-mask-guide]');
    expect(input.value).toBe('AB');
    expect(guide?.getAttribute('aria-hidden')).toBe('true');
    expect(guide?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('-9999');
    expect(new FormData(input.form ?? undefined).get('code')).toBe('AB');
    fireEvent.change(input, { target: { value: 'AB1234' } });
    expect(input.value).toBe('AB-1234');
    expect(input.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();
  });

  it('keeps placeholder and password text out of the guide', () => {
    render(
      <>
        <Input.Root aria-label="Empty" mask="AA-99" showMask placeholder="Enter code" />
        <Input.Root aria-label="Secret" type="password" mask="AA-99" showMask defaultValue="AB" />
      </>,
    );
    const empty = screen.getByRole('textbox', { name: 'Empty' });
    const secret = screen.getByLabelText('Secret');
    expect(empty.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();
    expect(secret.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();
  });

  it('hides the guide during composition and restores it after a form reset', async () => {
    const editor = createSamblElement('input');
    const span = createSamblElement('span');
    render(
      <form>
        <MaskControl
          editor={editor}
          start={span}
          end={span}
          aria-label="Masked"
          mask="AA-99"
          showMask
          defaultValue="AB"
        />
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Masked' }) as HTMLInputElement;
    expect(input.parentElement?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('-99');
    fireEvent.compositionStart(input);
    expect(input.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();
    fireEvent.compositionEnd(input);
    fireEvent.change(input, { target: { value: 'AB12' } });
    expect(input.parentElement?.querySelector('[data-sambl-mask-guide]')).toBeNull();
    input.form?.reset();
    await vi.waitFor(() => {
      expect(input.value).toBe('AB');
      expect(input.parentElement?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('-99');
    });
  });

  it('updates the guide for controlled inline input and textarea values', () => {
    function Controlled() {
      const [value, setValue] = useState('AB');
      return (
        <>
          <InlineInput.Root
            aria-label="Inline"
            mask="AA-9999"
            showMask
            value={value}
            onValueChange={setValue}
          />
          <Textarea.Root
            aria-label="Notes"
            mask="AA-9999"
            showMask
            value={value}
            onValueChange={setValue}
          />
        </>
      );
    }
    render(<Controlled />);
    const inline = screen.getByRole('textbox', { name: 'Inline' }) as HTMLTextAreaElement;
    const textarea = screen.getByRole('textbox', { name: 'Notes' }) as HTMLTextAreaElement;
    for (const editor of [inline, textarea]) {
      expect(editor.parentElement?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe(
        '-9999',
      );
    }
    fireEvent.change(inline, { target: { value: 'AB12' } });
    expect(textarea.value).toBe('AB-12');
    expect(textarea.parentElement?.querySelector('[data-sambl-mask-hint]')?.textContent).toBe('99');
  });

  it('rejects invalid input during a paste and edits a mixed pattern', () => {
    const onValueChange = vi.fn();
    render(<Input.Root aria-label="Mixed code" mask="AA-9999" onValueChange={onValueChange} />);
    const input = screen.getByRole('textbox', { name: 'Mixed code' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'АБ1x234' } });
    expect(input.value).toBe('АБ-1234');
    expect(onValueChange).toHaveBeenLastCalledWith('АБ-1234');
    fireEvent.change(input, { target: { value: 'АБ-1294' } });
    expect(input.value).toBe('АБ-1294');
  });

  it('applies a mask to Input.Root while preserving labels and callbacks', () => {
    const onValueChange = vi.fn();
    render(
      <Field.Root>
        <Field.Label>Date</Field.Label>
        <Field.Control>
          <Input.Root mask="99/99/9999" onValueChange={onValueChange} />
        </Field.Control>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Date' });
    fireEvent.change(input, { target: { value: '12092026' } });
    expect((input as HTMLInputElement).value).toBe('12/09/2026');
    expect(onValueChange).toHaveBeenCalledWith('12/09/2026');
  });

  it('supports a controlled value', () => {
    function Controlled() {
      const [value, setValue] = useState('');
      return (
        <Field.Root>
          <Field.Label>Code</Field.Label>
          <Field.Control>
            <Input.Root mask="AA-99" value={value} onValueChange={setValue} />
          </Field.Control>
        </Field.Root>
      );
    }
    render(<Controlled />);
    const input = screen.getByRole('textbox', { name: 'Code' });
    fireEvent.change(input, { target: { value: 'AB34' } });
    expect((input as HTMLInputElement).value).toBe('AB-34');
  });

  it('uses the same mask control for phone numbers and allows an override', () => {
    render(
      <Field.Root>
        <Field.Label>Phone</Field.Label>
        <Field.Control>
          <Input.Root type="tel" mask="+9 999 999 99 99" defaultValue="77777777777" />
        </Field.Control>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Phone' }) as HTMLInputElement;
    expect(input.type).toBe('tel');
    expect(input.value).toBe('+7 777 777 77 77');
  });

  it('formats localized units in a text field and keeps the symbol in an end addon', () => {
    const onNumberChange = vi.fn();
    render(
      <Field.Root>
        <Field.Label>Storage</Field.Label>
        <Field.Control>
          <Input.Root
            mask={{ style: 'unit', unit: 'kilobyte' }}
            locale="en-US"
            symbolPlacement="end"
            defaultValue={1234}
            onNumberChange={onNumberChange}
          />
        </Field.Control>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Storage' }) as HTMLInputElement;
    expect(input.value).toBe('1,234');
    expect(input.parentElement?.textContent).toContain('kB');
    fireEvent.change(input, { target: { value: '2345' } });
    expect(input.value).toBe('2,345');
    expect(onNumberChange).toHaveBeenCalledWith(2345);
  });

  it('updates a long unit label as the value changes', () => {
    render(
      <Field.Root>
        <Field.Label>Duration</Field.Label>
        <Field.Control>
          <Input.Root
            mask={{ style: 'unit', unit: 'hour', unitDisplay: 'long' }}
            symbolPlacement="end"
            defaultValue={1}
          />
        </Field.Control>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Duration' }) as HTMLInputElement;
    expect(input.parentElement?.textContent).toContain('hour');
    fireEvent.change(input, { target: { value: '2' } });
    expect(input.parentElement?.textContent).toContain('hours');
  });

  it('reformats an uncontrolled value when the selected unit changes', () => {
    const { rerender } = render(
      <InlineInput.Root
        aria-label="Measure"
        mask={{ style: 'unit', unit: 'kilobyte' }}
        symbolPlacement="end"
        defaultValue={12}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Measure' }) as HTMLInputElement;
    expect(input.parentElement?.textContent).toContain('kB');
    rerender(
      <InlineInput.Root
        aria-label="Measure"
        mask={{ style: 'unit', unit: 'meter' }}
        symbolPlacement="end"
        defaultValue={12}
      />,
    );
    expect(input.value).toBe('12');
    expect(input.parentElement?.textContent).toContain('m');
    expect(input.parentElement?.textContent).not.toContain('kB');
  });

  it('uses locale-specific separators and a currency prefix in an inline input', () => {
    const onNumberChange = vi.fn();
    render(
      <InlineInput.Root
        aria-label="Price"
        mask={{ style: 'currency', currency: 'EUR' }}
        locale="de-DE"
        symbolPlacement="start"
        defaultValue={1234.5}
        onNumberChange={onNumberChange}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Price' }) as HTMLInputElement;
    expect(input.value).toBe('1.234,50');
    expect(input.parentElement?.textContent).toContain('€');
    fireEvent.change(input, { target: { value: '2.345,60' } });
    expect(onNumberChange).toHaveBeenCalledWith(2345.6);
    expect(input.value).toBe('2.345,60');
  });

  it('keeps a partial localized decimal editable until blur', () => {
    render(
      <InlineInput.Root
        aria-label="Amount"
        mask={{ style: 'currency', currency: 'EUR' }}
        locale="de-DE"
        symbolPlacement="end"
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Amount' }) as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '1,' } });
    expect(input.value).toBe('1,');
    fireEvent.change(input, { target: { value: '1,2' } });
    expect(input.value).toBe('1,2');
    fireEvent.blur(input);
    expect(input.value).toBe('1,20');
  });

  it('returns the canonical fraction for percent formatting', () => {
    const onNumberChange = vi.fn();
    render(
      <InlineInput.Root
        aria-label="Progress"
        mask={{ style: 'percent' }}
        defaultValue={0.25}
        onNumberChange={onNumberChange}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Progress' }) as HTMLInputElement;
    expect(input.value).toBe('25%');
    fireEvent.change(input, { target: { value: '50' } });
    expect(input.value).toBe('50%');
    expect(onNumberChange).toHaveBeenCalledWith(0.5);
  });

  it('updates controlled numeric values and accepts localized digits', () => {
    function Controlled() {
      const [value, setValue] = useState(10);
      return (
        <InlineInput.Root
          aria-label="Amount"
          mask={{ style: 'decimal' }}
          locale="ar-EG"
          value={value}
          onNumberChange={(next) => setValue(next ?? 0)}
        />
      );
    }
    render(<Controlled />);
    const input = screen.getByRole('textbox', { name: 'Amount' }) as HTMLInputElement;
    expect(input.value).toBe(new Intl.NumberFormat('ar-EG').format(10));
    fireEvent.change(input, { target: { value: '١٢٣٤' } });
    expect(input.value).toBe(new Intl.NumberFormat('ar-EG').format(1234));
    expect(parseLocalizedNumber('١٬٢٣٤٫٥', 'ar-EG')).toBe(1234.5);
  });

  it('retains a pattern mask for inline editing without a visual mask layer', () => {
    render(<InlineInput.Root aria-label="Date" mask="99/99/9999" />);
    const input = screen.getByRole('textbox', { name: 'Date' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '12092026' } });
    expect(input.value).toBe('12/09/2026');
    expect(input.parentElement?.querySelector('[data-sambl-inline-prefix]')).toBeNull();
    expect(input.parentElement?.querySelector('[data-sambl-inline-postfix]')).toBeNull();
  });
});
