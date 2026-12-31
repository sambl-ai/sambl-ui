import { UiCodeSelectionError } from './ui-code-errors';
import { compositionExamples } from './ui-code-examples';
import { sliderInputKeys } from './ui-code-slider';

function checkUnitInputs(inputs: Record<string, string>): void {
  if (inputs.unit !== undefined) {
    try {
      new Intl.NumberFormat('en', { style: 'unit', unit: inputs.unit });
    } catch {
      throw new UiCodeSelectionError('Expected a supported Intl unit identifier.');
    }
  }
  if (inputs.unitDisplay !== undefined && !['short', 'long', 'narrow'].includes(inputs.unitDisplay))
    throw new UiCodeSelectionError('Expected unitDisplay=short, long or narrow.');
}

function checkCurrencyInputs(inputs: Record<string, string>): void {
  if (inputs.currency !== undefined) {
    try {
      new Intl.NumberFormat('en', { style: 'currency', currency: inputs.currency });
    } catch {
      throw new UiCodeSelectionError('Expected a three-letter Intl currency code.');
    }
  }
  if (
    inputs.currencyDisplay !== undefined &&
    !['symbol', 'narrowSymbol', 'code', 'name'].includes(inputs.currencyDisplay)
  )
    throw new UiCodeSelectionError('Expected currencyDisplay=symbol, narrowSymbol, code or name.');
}

function checkRouter(router: string | undefined) {
  if (router !== undefined && !['next', 'tanstack'].includes(router)) {
    throw new UiCodeSelectionError('Choose router=next or router=tanstack for Link.');
  }
}

export const checkInputs = (name: string, inputs: Record<string, string>): void => {
  const allowed = Object.hasOwn(compositionExamples, name)
    ? ['example']
    : name === 'image'
      ? ['src', 'alt']
      : name === 'markdown'
        ? ['tag', 'src', 'alt']
        : [];
  if (name === 'link') {
    allowed.push('router');
    checkRouter(inputs.router);
  }
  if (name === 'slider') allowed.push(...sliderInputKeys);
  if (
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['unit', 'unit-render-props'].includes(inputs.example)
  ) {
    allowed.push('unit', 'unitDisplay');
    checkUnitInputs(inputs);
  }
  if (
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['currency', 'currency-render-props'].includes(inputs.example)
  ) {
    allowed.push('currency', 'currencyDisplay');
    checkCurrencyInputs(inputs);
  }
  if (name === 'field') {
    allowed.push('label');
    if (inputs.example === 'search') allowed.push('loading');
    for (const key of ['label', 'loading']) {
      const value = inputs[key];
      if (value !== undefined && !['true', 'false'].includes(value))
        throw new UiCodeSelectionError(`Expected ${key}=true or false.`);
    }
  }
  for (const key of Object.keys(inputs)) {
    if (!allowed.includes(key)) {
      throw new UiCodeSelectionError(
        `Unsupported input ${key} for ${name}. Choose: ${allowed.join(', ') || '(none)'}.`,
      );
    }
  }
};
