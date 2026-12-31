import { UiCodeSelectionError } from './ui-code-errors';
import type { UiCodeApiManifest } from './ui-code-reference';

export const controlledText =
  'value={value} onChange={(event) => setValue(event.currentTarget.value)}';

const units: Record<string, [string, string]> = {
  Input: ['Volume in liters', 'liter'],
  InlineInput: ['Weight in kilograms', 'kilogram'],
  Textarea: ['Speed in kilometers per hour', 'kilometer-per-hour'],
};

function editorProps(name: string, inputs: Record<string, string>, example?: string) {
  if (example === 'masked')
    return 'aria-label="Access code" mask="AA-9999" placeholder="AA-9999" value={value} onValueChange={setValue}';
  if (example === 'currency') {
    const display = inputs.currencyDisplay ? `, currencyDisplay: '${inputs.currencyDisplay}'` : '';
    return `aria-label="Budget" mask={{ style: 'currency', currency: '${(inputs.currency ?? 'USD').toUpperCase()}'${display} }} locale="en-US" value={value} onValueChange={setValue}`;
  }
  if (example === 'controlled') return `aria-label="Project name" ${controlledText}`;
  if (example === 'no-placeholder') return 'aria-label="Project name"';
  if (example === 'unit') {
    const [description, defaultUnit] = units[name];
    const unit = inputs.unit ?? defaultUnit;
    const label = unit === defaultUnit ? description : `Amount in ${unit}`;
    const display = inputs.unitDisplay ? `, unitDisplay: '${inputs.unitDisplay}'` : '';
    return `aria-label="${label}" mask={{ style: 'unit', unit: '${unit}'${display} }} locale="en-US" inputMode="decimal" placeholder="0"`;
  }
  return 'aria-label="Amount" placeholder="0.00"';
}

function intlRenderProps(
  name: string,
  attrs: string,
  inputs: Record<string, string>,
  props: Record<string, string>,
  currency: boolean,
) {
  const value = currency ? (inputs.currency ?? 'USD').toUpperCase() : (inputs.unit ?? 'kilogram');
  const spelling = currency
    ? (inputs.currencyDisplay ?? 'symbol')
    : (inputs.unitDisplay ?? 'short');
  const mask = currency
    ? `style: 'currency', currency: '${value}', currencyDisplay: '${spelling}'`
    : `style: 'unit', unit: '${value}', unitDisplay: '${spelling}'`;
  const height = name === 'Textarea' ? ` ${textareaHeight(undefined, props)}` : '';
  return `import { ${name} } from '@sambl/ui';

<${name}.Root${attrs} aria-label="Amount in ${value}"
  defaultValue="2" locale="en-US" mask={{ ${mask} }} inputMode="decimal"${height}>
  <${name}.AddonStart>{({ intlUnit, symbolPlacement }) => symbolPlacement === 'start' ? intlUnit : null}</${name}.AddonStart>
  <${name}.AddonEnd>{({ intlUnit, symbolPlacement }) => symbolPlacement === 'end' ? intlUnit : null}</${name}.AddonEnd>
</${name}.Root>;`;
}

function textareaHeight(example: string | undefined, props: Record<string, string>) {
  const fixed = example === 'fixed' || props.autoResize === 'false';
  const unlimited =
    example === 'unlimited' || (props.autoResize === 'true' && props.maxRows === undefined);
  if ((fixed && unlimited) || ((fixed || unlimited) && props.maxRows !== undefined))
    throw new UiCodeSelectionError(
      'Use maxRows only for capped auto height. Check the selected example and autoResize.',
    );
  const rows = Number(props.rows ?? (fixed ? 5 : 1));
  const limit = Number(props.maxRows ?? 5);
  if (rows < 1 || (!fixed && !unlimited && limit < rows))
    throw new UiCodeSelectionError(
      'Use at least one row. Max rows must be at least the starting row count.',
    );
  return [
    props.rows === undefined && `rows={${rows}}`,
    unlimited && props.autoResize === undefined && 'autoResize',
    !fixed && !unlimited && props.maxRows === undefined && `maxRows={${limit}}`,
  ]
    .filter(Boolean)
    .join(' ');
}

type PartSettings = Record<string, Record<string, string>>;

function editorChildren(
  name: string,
  example: string | undefined,
  parts: readonly string[],
  settings: PartSettings,
  count: boolean,
  inputs: Record<string, string>,
) {
  const textarea = name === 'Textarea';
  const formatted = example === 'unit' || example === 'currency';
  function addon(part: string, content: string, present: boolean) {
    const align = settings[part]?.alignSelf;
    if (!present) {
      if (align) throw new UiCodeSelectionError(`Select ${part} before setting its alignment.`);
      return '';
    }
    const tag = `${name}.${part}`;
    const attr = align ? ` alignSelf=${JSON.stringify(align)}` : '';
    return formatted ? `<${tag}${attr} />` : `<${tag}${attr}>${content}</${tag}>`;
  }
  const placeholder = example === 'addon' ? 'Add a comment' : 'Project notes';
  const editor =
    textarea && !formatted && example !== 'masked'
      ? `aria-label="${placeholder}" placeholder="${placeholder}"${count ? ' maxLength={280}' : ''}${count || example === 'controlled' ? ` ${controlledText}` : ''}`
      : editorProps(name, inputs, example);
  return {
    editor,
    children: [
      addon('AddonStart', textarea ? 'Note' : '$', parts.includes('AddonStart')),
      addon(
        'AddonEnd',
        count
          ? '<CharacterCount count={value.length} total={280} />'
          : example === 'masked'
            ? 'Code'
            : 'USD',
        count || parts.includes('AddonEnd'),
      ),
      parts.includes('ClearTrigger')
        ? `<${name}.ClearTrigger aria-label="Clear input">Clear</${name}.ClearTrigger>`
        : '',
    ]
      .filter(Boolean)
      .join('\n  '),
  };
}

export function renderEditorTemplate(
  name: string,
  attrs: string,
  api: UiCodeApiManifest['components'][string],
  parts: readonly string[],
  example?: string,
  settings: PartSettings = {},
  inputs: Record<string, string> = {},
  props: Record<string, string> = {},
) {
  if (!['Input', 'InlineInput', 'Textarea'].includes(name) || !api.parts.includes('Root'))
    return null;
  if (example === 'unit-render-props' || example === 'currency-render-props')
    return intlRenderProps(name, attrs, inputs, props, example === 'currency-render-props');
  const count =
    name === 'Textarea' &&
    example !== 'unit' &&
    example !== 'currency' &&
    example !== 'masked' &&
    (example === 'addon' || parts.includes('AddonEnd'));
  const { editor, children } = editorChildren(name, example, parts, settings, count, inputs);
  const imports = `import { ${count ? 'CharacterCount, ' : ''}${name} } from '@sambl/ui';`;
  const controlled =
    count || example === 'controlled' || example === 'masked' || example === 'currency';
  const height = name === 'Textarea' ? ` ${textareaHeight(example, props)}` : '';
  const jsx = `<${name}.Root${attrs} ${editor}${height}>${children ? `\n  ${children}\n` : ''}</${name}.Root>`;
  if (!controlled) return `${imports}\n\n${jsx};`;
  return `import { useState } from 'react';
${imports}

function Example() {
  const [value, setValue] = useState('${example === 'currency' ? '1250' : ''}');
  return (
    ${jsx}
  );
}

<Example />;`;
}
