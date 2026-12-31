import type {
  runUiCode,
  UiCodeComponentReference,
  UiCodeGeneration,
} from '@sambl/token-contract/ui-code';
import { optionalUiParts, supportsExampleParts } from '@sambl/token-contract/ui-code';
export const dataFor = (result: ReturnType<typeof runUiCode>): UiCodeGeneration | null =>
  result.ok ? (result.data as UiCodeGeneration) : null;

export const initialExample = (name: string) => (name === 'icon' ? 'packs' : '');
export const initialBuilderInputs = () => ({
  src: '/image-example.png',
  alt: 'Abstract colorful shapes',
});

export const hasPlaygroundControls = (
  component: UiCodeComponentReference,
  selectablePartProps: UiCodeComponentReference['partProps'],
  selectableParts: readonly string[],
  needsImage: boolean,
): boolean =>
  component.sizes.length > 0 ||
  component.dimensionOrder.length > 0 ||
  Object.keys(component.publicProps ?? {}).length > 0 ||
  Object.keys(selectablePartProps ?? {}).length > 0 ||
  selectableParts.length > 0 ||
  needsImage;

export const dimensionsFor = (
  component: UiCodeComponentReference,
  dimensions: Record<string, string>,
): Record<string, string> => {
  const fallback =
    component.name === 'markdown' && !component.dimensionValues.tag?.includes('paragraph')
      ? component.dimensionValues.tag?.[0]
      : undefined;
  return fallback && !dimensions.tag ? { ...dimensions, tag: fallback } : dimensions;
};

export const imageInputRequired = (
  component: UiCodeComponentReference,
  dimensions: Record<string, string>,
) => component.name === 'image' || (component.name === 'markdown' && dimensions.tag === 'image');

export function initialProps(component: UiCodeComponentReference): Record<string, string> {
  const presets =
    component.name === 'typography' ? component.publicProps?.preset?.values : undefined;
  const preset = presets?.find((v) => v === 'compact.300.default') ?? presets?.[0];
  return preset ? { preset } : {};
}
export function updateOption(current: Record<string, string>, key: string, value: string) {
  const next = { ...current };
  if (value) next[key] = value;
  else delete next[key];
  return next;
}
type PartProps = Record<string, Record<string, string>>;
export function updatePartProp(current: PartProps, part: string, key: string, value: string) {
  const next = { ...current, [part]: updateOption(current[part] ?? {}, key, value) };
  if (Object.keys(next[part]).length === 0) delete next[part];
  return next;
}
export function partPropsForSelection(
  name: string,
  current: PartProps,
  parts: string[],
  next: string[],
) {
  if (next.includes('Icon'))
    return updatePartProp(current, name === 'button' ? 'Label' : 'Content', 'preset', '');
  if (name !== 'textarea') return current;
  return parts
    .filter((part) => !next.includes(part))
    .reduce((props, part) => updatePartProp(props, part, 'alignSelf', ''), current);
}
export function propsForExample(name: string, example: string, current: Record<string, string>) {
  if (['input', 'inline-input', 'textarea'].includes(name)) {
    const { showMask, symbolPlacement, maxRows, ...rest } = current;
    const formatted = ['currency', 'unit', 'unit-render-props', 'currency-render-props'].includes(
      example,
    );
    return {
      ...rest,
      ...(showMask && example === 'masked' ? { showMask } : {}),
      ...(formatted && symbolPlacement ? { symbolPlacement } : {}),
      ...(maxRows && !['fixed', 'unlimited'].includes(example) ? { maxRows } : {}),
    };
  }
  if (name === 'field' && example === 'validation') {
    const { invalid, error, ...rest } = current;
    return rest;
  }
  return current;
}
export function partPropsForExample(name: string, current: Record<string, Record<string, string>>) {
  if (!['input', 'textarea', 'inline-input'].includes(name)) return current;
  const { AddonStart, AddonEnd, ...rest } = current;
  return rest;
}

export function partsFor(name: string, parts: readonly string[] = [], example = '') {
  if (
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['unit-render-props', 'currency-render-props'].includes(example)
  )
    return [];
  if (name === 'textarea' && example === 'addon')
    return optionalUiParts(name, parts).filter((part) => part !== 'AddonEnd');
  return example && !supportsExampleParts(name) ? [] : optionalUiParts(name, parts);
}
export function exampleInputs(
  name: string,
  needsImage: boolean,
  inputs: Record<string, string>,
  example: string,
): Record<string, string> {
  if (needsImage) return inputs;
  if (
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['unit', 'unit-render-props'].includes(example)
  )
    return {
      example,
      ...(inputs.unit ? { unit: inputs.unit } : {}),
      ...(inputs.unitDisplay ? { unitDisplay: inputs.unitDisplay } : {}),
    };
  if (
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['currency', 'currency-render-props'].includes(example)
  )
    return {
      example,
      ...(inputs.currency ? { currency: inputs.currency } : {}),
      ...(inputs.currencyDisplay ? { currencyDisplay: inputs.currencyDisplay } : {}),
    };
  return example ? { example } : {};
}

export function typedProps(
  values: Record<string, string>,
  schema?: UiCodeComponentReference['publicProps'],
) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      schema?.[key]?.type === 'boolean'
        ? value === 'true'
        : schema?.[key]?.type === 'number'
          ? Number(value)
          : value,
    ]),
  );
}
export function availablePartProps(component: UiCodeComponentReference) {
  if (component.name === 'shape' || component.name === 'chips') return {};
  return Object.fromEntries(
    Object.entries(component.partProps ?? {}).filter(
      ([part]) =>
        !(part === 'Item' && component.name !== 'list') &&
        !(part === 'Trigger' && component.name === 'tabs'),
    ),
  );
}

export function exampleSelector(name: string): {
  label: string;
  defaultLabel: string;
  labels?: Record<string, string>;
  hidden?: string;
} {
  if (['accordion', 'cell', 'list'].includes(name))
    return { label: 'Example', defaultLabel: 'Simple', labels: { board: 'With Board' } };
  if (name === 'slider')
    return { label: 'Example', defaultLabel: 'Single value', labels: { range: 'Range' } };
  if (name === 'loader')
    return { label: 'Example', defaultLabel: 'Preset colors', labels: { custom: 'Custom colors' } };
  if (name === 'tabs' || name === 'progress') return { label: 'Example', defaultLabel: 'Simple' };
  if (name === 'select')
    return {
      label: 'Example',
      defaultLabel: 'Simple',
      labels: { grouped: 'Grouped items', custom: 'Custom item', 'item-loading': 'Item loading' },
    };
  if (name === 'dropdown') return { label: 'Example', defaultLabel: 'Simple' };
  if (name === 'button' || name === 'flex-button')
    return { label: 'Composition', defaultLabel: 'Text' };
  if (name === 'checkbox')
    return {
      label: 'Example',
      defaultLabel: 'Default indicator',
      labels: { custom: 'Custom indicator', 'controlled-group': 'Controlled group' },
    };
  if (name === 'radio')
    return {
      label: 'Example',
      defaultLabel: 'Row direction',
      labels: {
        single: 'Single',
        column: 'Column direction',
        custom: 'Custom indicator',
        'item-disabled': 'Item disabled',
      },
    };
  if (name === 'segmented-control')
    return {
      label: 'Example',
      defaultLabel: 'Uncontrolled',
      labels: { 'item-disabled': 'Item disabled' },
    };
  if (name === 'tab-bar')
    return {
      label: 'Example',
      defaultLabel: 'Text only',
      labels: {
        'icons-horizontal': 'Icon beside label',
        'icons-vertical': 'Icon above label',
      },
    };
  if (name === 'switch') return { label: 'Example', defaultLabel: 'Uncontrolled' };
  if (name === 'tooltip')
    return { label: 'Placement', defaultLabel: 'bottom · default', hidden: 'bottom' };
  if (name === 'chips')
    return {
      label: 'Example',
      defaultLabel: 'Inherit group styles',
      labels: {
        size: 'Size override',
        intent: 'Intent override',
        background: 'Custom background',
        'item-disabled': 'One Chip Disabled',
      },
    };
  if (name === 'toast' || name === 'notification-provider')
    return { label: 'Placement', defaultLabel: 'bottom-end · default', hidden: 'bottom-end' };
  if (name === 'snackbar') return { label: 'Example', defaultLabel: 'Undo notification' };
  if (name === 'textarea')
    return {
      label: 'Example',
      defaultLabel: 'Auto height',
      labels: {
        fixed: 'Fixed height',
        unlimited: 'Auto height without limit',
        addon: 'With addon',
        masked: 'Masked',
      },
    };
  if (name === 'inline-input')
    return {
      label: 'Example',
      defaultLabel: 'Plain text',
      labels: { 'no-placeholder': 'Without placeholder' },
    };
  if (name === 'input') return { label: 'Example', defaultLabel: 'Plain text' };
  if (name === 'icon')
    return {
      label: 'Example',
      defaultLabel: 'Custom SVG',
      labels: {
        packs: 'All packs',
        mono: 'Monochrome',
        color: 'Color',
        stock: 'Single icon',
        project: 'Project icon',
      },
    };
  return { label: 'Example', defaultLabel: 'Text field' };
}

export function loaderTones(component: UiCodeComponentReference, variant?: string) {
  const tones = component.dimensionValues.tone ?? [];
  const selectors = component.variantSelectors.map((selector) => selector.split('|'));
  const matches = selectors.filter(
    (parts) =>
      parts.includes(`variant=${variant}`) && parts.some((part) => part.startsWith('tone=')),
  );
  return matches.length
    ? tones.filter((tone) => matches.some((parts) => parts.includes(`tone=${tone}`)))
    : tones;
}

export function validDimensions(
  component: UiCodeComponentReference,
  values: Record<string, string>,
  defaults: Record<string, string>,
) {
  const dimensions = dimensionsFor(component, values);
  if (component.name !== 'loader') return dimensions;
  const options = loaderTones(component, dimensions.variant ?? defaults.variant);
  if (!options.length || options.includes(dimensions.tone ?? defaults.tone)) return dimensions;
  return { ...dimensions, tone: options[0] };
}

export function defaultUnit(name: string, example: string) {
  if (example === 'unit' && name === 'textarea') return 'kilometer-per-hour';
  if (example === 'unit' && name === 'input') return 'liter';
  return 'kilogram';
}
