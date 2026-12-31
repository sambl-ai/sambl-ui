import {
  type ChangeEvent,
  type ComponentType,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSyncFieldValue } from './field-value-context';
import type { InputMaskOptions, MaskedNumberFormat } from './input-mask.types';
import {
  formatIntlNumber,
  formatMaskedValue,
  formatMaskGuide,
  parseLocalizedNumber,
} from './input-mask.utils';
import { MaskGuide } from './input-mask-guide';
import type { SamblElementProps } from './style-props.types';

type Formatting = {
  mask?: string;
  numberFormat?: MaskedNumberFormat;
  locale?: string;
  symbolPlacement?: 'inline' | 'start' | 'end';
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (formatted: string) => void;
  onNumberChange?: (value: number | null) => void;
};

type EditorElement = HTMLInputElement | HTMLTextAreaElement;

function useFormattedControl({
  mask,
  numberFormat,
  locale = 'en-US',
  symbolPlacement = 'inline',
  value,
  defaultValue,
  onValueChange,
  onNumberChange,
}: Formatting) {
  const formatter = useMemo(
    () => (numberFormat ? new Intl.NumberFormat(locale, numberFormat) : null),
    [locale, numberFormat],
  );
  const toNumber = (input: string | number | null): number | null => {
    if (typeof input === 'number') return input;
    const parsed = parseLocalizedNumber(input ?? '', locale);
    if (parsed === null) return null;
    return numberFormat?.style === 'percent' && /[%٪]/u.test(input ?? '') ? parsed / 100 : parsed;
  };
  const formatValue = (input: string | number | null): string => {
    if (input === null) return '';
    if (!formatter) return formatMaskedValue(String(input), mask ?? '');
    const numeric = toNumber(input);
    if (numeric === null) return '';
    return formatIntlNumber(numeric, formatter, symbolPlacement).text;
  };
  const initialValue = () => {
    if (!formatter) return formatValue(defaultValue ?? '');
    return toNumber(defaultValue ?? '');
  };
  const [uncontrolledValue, setUncontrolledValue] = useState(initialValue);
  const [composingValue, setComposingValue] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const controlled = value !== undefined;
  const displayed =
    composingValue ?? editingValue ?? formatValue(controlled ? value : uncontrolledValue);
  const current = controlled ? value : uncontrolledValue;
  const currentNumber = toNumber(current);
  const symbol = formatter ? formatIntlNumber(currentNumber ?? 0, formatter, 'end').symbol : '';

  const commit = (input: EditorElement) => {
    if (!formatter) {
      const formatted = formatMaskedValue(input.value, mask ?? '');
      input.value = formatted;
      if (!controlled) setUncontrolledValue(formatted);
      onValueChange?.(formatted);
      return formatted;
    }
    const parsed = parseLocalizedNumber(input.value, locale);
    const numeric =
      parsed === null ? null : numberFormat?.style === 'percent' ? parsed / 100 : parsed;
    const formatted =
      numeric === null ? '' : formatIntlNumber(numeric, formatter, symbolPlacement).text;
    if (editingValue !== null) setEditingValue(input.value);
    else input.value = formatted;
    if (!controlled) setUncontrolledValue(numeric);
    onValueChange?.(numeric === null ? '' : formatter.format(numeric));
    onNumberChange?.(numeric);
    return formatted;
  };

  const handleChange = (event: ChangeEvent<EditorElement>) => {
    const input = event.currentTarget;
    if (composingValue !== null) {
      setComposingValue(input.value);
      return;
    }
    if (formatter && editingValue !== null) {
      commit(input);
      return;
    }
    const caret = input.selectionStart;
    const beforeCaret = caret === null ? '' : input.value.slice(0, caret);
    const formatted = commit(input);
    if (caret !== null) {
      const nextCaret = formatter
        ? formatted.length
        : formatMaskedValue(beforeCaret, mask ?? '').length;
      queueMicrotask(() => input.setSelectionRange(nextCaret, nextCaret));
    }
  };

  return {
    displayed,
    composing: composingValue !== null,
    symbol,
    setComposingValue,
    setEditingValue,
    commit,
    handleChange,
    reset() {
      setComposingValue(null);
      setEditingValue(null);
      if (!controlled) setUncontrolledValue(initialValue());
    },
  };
}

export type MaskControlProps = Omit<SamblElementProps<'input'>, 'mask'> &
  InputMaskOptions & {
    editor: ComponentType<SamblElementProps<'input'>>;
    start: ComponentType<SamblElementProps<'span'>>;
    end: ComponentType<SamblElementProps<'span'>>;
    onSymbolChange?: (symbol: string, side: 'start' | 'end' | null) => void;
    existingSymbolSlots?: { start: boolean; end: boolean };
  };

/** An ordinary editor stays native until the caller supplies a mask. */
export function MaskControl({
  editor: Editor,
  start: Start,
  end: End,
  mask,
  showMask,
  locale,
  symbolPlacement,
  onValueChange,
  onNumberChange,
  onSymbolChange,
  existingSymbolSlots,
  ...props
}: MaskControlProps) {
  if (!mask) return <Editor {...props} />;
  return (
    <FormattedControl
      editor={Editor}
      start={Start}
      end={End}
      mask={mask}
      showMask={showMask}
      locale={locale}
      symbolPlacement={symbolPlacement}
      onValueChange={onValueChange}
      onNumberChange={onNumberChange}
      onSymbolChange={onSymbolChange}
      existingSymbolSlots={existingSymbolSlots}
      {...props}
    />
  );
}

// A masked input is rendered with a React value even when the caller supplied defaultValue.
// Restore that initial state on a successful native reset, including outside Field.Root.
function useMaskReset(ref: MaskControlProps['ref'], reset: () => void) {
  const editor = useRef<EditorElement | null>(null);
  useLayoutEffect(() => {
    const node = editor.current;
    const form = node?.form;
    if (!form) return;
    const onReset = (event: Event) => {
      queueMicrotask(() => {
        if (!event.defaultPrevented && editor.current === node) reset();
      });
    };
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  });
  const attach = useCallback(
    (node: EditorElement | null) => {
      editor.current = node;
      if (typeof ref === 'function') return ref(node as HTMLInputElement & HTMLTextAreaElement);
      if (ref) ref.current = node as HTMLInputElement & HTMLTextAreaElement;
    },
    [ref],
  );
  return { attach, editor };
}

function FormattedControl({
  ref,
  editor: Editor,
  start: Start,
  end: End,
  mask,
  showMask,
  locale,
  symbolPlacement,
  value,
  defaultValue,
  onValueChange,
  onNumberChange,
  onSymbolChange,
  existingSymbolSlots,
  onChange,
  onFocus,
  onBlur,
  onCompositionStart,
  onCompositionEnd,
  inputMode,
  ...props
}: MaskControlProps) {
  const numberFormat = typeof mask === 'object' ? mask : undefined;
  const control = useFormattedControl({
    mask: typeof mask === 'string' ? mask : undefined,
    numberFormat,
    locale,
    symbolPlacement,
    value: typeof value === 'object' ? value.join('') : value,
    defaultValue: typeof defaultValue === 'object' ? defaultValue.join('') : defaultValue,
    onValueChange,
    onNumberChange,
  });
  const { attach: editorRef, editor } = useMaskReset(ref, control.reset);
  useSyncFieldValue();
  const start = symbolPlacement === 'start' && control.symbol;
  const end = symbolPlacement === 'end' && control.symbol;
  const existingSide = start ? 'start' : end ? 'end' : null;
  const guideSuffix =
    showMask && typeof mask === 'string' && props.type !== 'password'
      ? formatMaskGuide(control.displayed, mask)
      : '';
  const showGuide = Boolean(
    guideSuffix && !control.composing && (control.displayed !== '' || !props.placeholder),
  );
  useLayoutEffect(() => {
    onSymbolChange?.(control.symbol, existingSide);
    return () => onSymbolChange?.('', null);
  }, [control.symbol, existingSide, onSymbolChange]);
  return (
    <>
      {start && !existingSymbolSlots?.start && (
        <Start data-sambl-auto-unit="">{control.symbol}</Start>
      )}
      <Editor
        {...props}
        ref={editorRef}
        type={numberFormat ? 'text' : props.type}
        inputMode={inputMode ?? (numberFormat ? 'decimal' : undefined)}
        value={control.displayed}
        onFocus={(event) => {
          if (numberFormat) control.setEditingValue(event.currentTarget.value);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          control.setEditingValue(null);
          onBlur?.(event);
        }}
        onCompositionStart={(event) => {
          control.setComposingValue(event.currentTarget.value);
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event) => {
          control.commit(event.currentTarget);
          control.setComposingValue(null);
          onCompositionEnd?.(event);
        }}
        onChange={(event) => {
          control.handleChange(event);
          onChange?.(event);
        }}
      />
      {showGuide && <MaskGuide editor={editor} prefix={control.displayed} suffix={guideSuffix} />}
      {end && !existingSymbolSlots?.end && <End data-sambl-auto-unit="">{control.symbol}</End>}
    </>
  );
}
