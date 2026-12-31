import type { sliderSettings, UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import type { IntlUnit } from '@sambl/ui';
import { defaultUnit, typedProps } from './reference-options';

export type PreviewSelection = {
  comparisonLabel?: string;
  sliderOptions?: ReturnType<typeof sliderSettings>;
  unitOptions?: {
    unit: IntlUnit | `${IntlUnit}-per-${IntlUnit}`;
    unitDisplay: 'short' | 'long' | 'narrow';
  };
  currencyOptions?: {
    currency: string;
    currencyDisplay: 'symbol' | 'narrowSymbol' | 'code' | 'name';
  };
  fieldOptions?: Record<string, boolean>;
  rootProps: Record<string, string | boolean | number>;
  partProps: Record<string, Record<string, string | boolean | number>>;
  mediaProps: Record<string, string>;
};

export const previewModuleKey = (
  section: string,
  name: string,
  parts: readonly string[],
  tag?: string,
  vectorShape?: string,
): string => {
  const base = `${section}:${name}`;
  if (parts.length) return `${base}:${[...parts].sort().join('+')}`;
  if (name === 'markdown' && tag) return `${base}:tag-${tag}`;
  if (name === 'shape' && vectorShape) return `${base}:vector`;
  return base;
};

export function playgroundPreview({
  component,
  size,
  selectedDimensions,
  props,
  partProps,
  field,
  parts,
  needsImage,
  inputs,
  example,
}: {
  component: UiCodeComponentReference;
  size: string;
  selectedDimensions: Record<string, string>;
  props: Record<string, string>;
  partProps: Record<string, Record<string, string>>;
  field: Record<string, string>;
  parts: string[];
  needsImage: boolean;
  inputs: Record<string, string>;
  example: string;
}) {
  const previewSelection: PreviewSelection = {
    ...(['input', 'inline-input', 'textarea'].includes(component.name) &&
    ['unit', 'unit-render-props'].includes(example)
      ? {
          unitOptions: {
            unit: (inputs.unit ?? defaultUnit(component.name, example)) as
              | IntlUnit
              | `${IntlUnit}-per-${IntlUnit}`,
            unitDisplay: (inputs.unitDisplay ?? 'short') as 'short' | 'long' | 'narrow',
          },
        }
      : {}),
    ...(['input', 'inline-input', 'textarea'].includes(component.name) &&
    ['currency', 'currency-render-props'].includes(example)
      ? {
          currencyOptions: {
            currency: inputs.currency ?? 'USD',
            currencyDisplay: (inputs.currencyDisplay ?? 'symbol') as
              | 'symbol'
              | 'narrowSymbol'
              | 'code'
              | 'name',
          },
        }
      : {}),
    fieldOptions: {
      label: field.label !== 'false',
      loading: field.loading === 'true',
      ...Object.fromEntries(parts.map((part) => [part, true])),
    },
    rootProps: {
      ...(size ? { size } : {}),
      ...Object.fromEntries(
        Object.entries(selectedDimensions).filter(
          ([axis]) => component.name !== 'markdown' || axis !== 'tag',
        ),
      ),
      ...typedProps(props, component.publicProps),
    },
    partProps: Object.fromEntries(
      Object.entries(partProps).map(([part, values]) => [
        part,
        typedProps(values, component.partProps?.[part]),
      ]),
    ),
    mediaProps: needsImage ? inputs : {},
  };
  const moduleKey = previewModuleKey(
    component.section,
    component.name,
    component.name === 'field' ? (example ? [example] : []) : example ? [example, ...parts] : parts,
    selectedDimensions.tag,
    partProps.Vector?.shape,
  );
  return { previewSelection, moduleKey };
}
