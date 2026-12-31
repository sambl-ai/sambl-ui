import type { UiComponentConfig, UiSlotStyles, UiStyle } from '../types';
import { isRecord, sortedEntries } from './json';

export const mergeStyle = (target: UiStyle, source: UiStyle): void => {
  for (const [key, value] of Object.entries(source)) {
    if (isRecord(value) && isRecord(target[key])) mergeStyle(target[key], value);
    else target[key] = value;
  }
};

export const mergeSlots = (target: UiSlotStyles, source: UiSlotStyles): void => {
  for (const [slot, style] of Object.entries(source)) {
    target[slot] ??= {};
    mergeStyle(target[slot], style);
  }
};

export const ensureSlotBase = (base: UiSlotStyles, slots: string[]): void => {
  for (const slot of slots) {
    base[slot] ??= {};
    base[slot].boxSizing ??= 'border-box';
    // Authored flex/grid display must not override Ark and native hidden states.
    base[slot]['&[hidden]:not([hidden="until-found"])'] = { display: 'none' };
  }
};

const builtInFragments = (group: string, value: string): string[] => {
  if (group === 'interaction') {
    return (
      {
        hover: [
          ':hover:not(:disabled):not([data-disabled])',
          '[data-hover]:not(:disabled):not([data-disabled])',
        ],
        pressed: [
          ':active:not(:disabled):not([data-disabled])',
          '[data-active]:not(:disabled):not([data-disabled])',
        ],
        focus: [':focus-visible', '[data-focus-visible]'],
        disabled: [':disabled', '[data-disabled]'],
      }[value] ?? [`[data-interaction="${value}"]`]
    );
  }
  if (group === 'validation') {
    if (value === 'error') return ['[data-invalid]', '[aria-invalid="true"]'];
    if (value === 'valid') return [':not([data-invalid]):not([aria-invalid="true"])'];
  }
  if (group === 'selection' || group === 'activation') return [`[data-state="${value}"]`];
  return [`[data-${group}="${value}"]`];
};

const combineSelectors = (
  states: Record<string, string>,
  slot: string,
  config: UiComponentConfig,
  recipeKey: string,
): string => {
  const child = slot !== 'root' && slot !== 'surface' && slot !== 'header';
  const marker = child ? `[data-sambl-root="${recipeKey}"]` : '&';
  let selectors = [marker];
  for (const [group, value] of sortedEntries(states)) {
    const custom =
      config.stateSelectorsBySlot?.[slot]?.[group]?.[value] ??
      config.stateSelectors?.[group]?.[value];
    if (custom && !custom.startsWith('&')) {
      throw new Error(`State selector ${group}=${value} for slot ${slot} must start with &`);
    }
    const fragments = custom?.startsWith('&')
      ? custom.split(',').map((part) => part.trim().slice(1))
      : builtInFragments(group, value);
    selectors = selectors.flatMap((selector) =>
      fragments.map((fragment) => `${selector}${fragment}`),
    );
  }
  return selectors.map((selector) => (child ? `${selector} &` : selector)).join(', ');
};

export const stateStyle = (
  style: UiSlotStyles,
  states: Record<string, string>,
  config: UiComponentConfig,
  recipeKey: string,
): UiSlotStyles => {
  const result: UiSlotStyles = {};
  for (const [slot, properties] of Object.entries(style)) {
    const selector = combineSelectors(states, slot, config, recipeKey);
    result[slot] = { [selector]: properties };
  }
  return result;
};
