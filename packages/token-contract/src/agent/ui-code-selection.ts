import { invalidChipAxes } from '../internal/chip-axes';
import { parseComponentSelector } from '../internal/component-selectors';
import { UiCodeSelectionError } from './ui-code-errors';
import { fieldPartOptions } from './ui-code-fields';
import { checkParts } from './ui-code-parts';
import { actionTextPart } from './ui-code-presets';
import type { UiCodeApiManifest, UiCodeComponentReference } from './ui-code-reference';

const matchesSelection = (selector: string, dimensions: Record<string, string>): boolean => {
  const parsed = parseComponentSelector(selector);
  if (!parsed) return false;
  return Object.entries(dimensions).every(([axis, value]) => parsed.get(axis) === value);
};

export const checkSelection = (
  reference: UiCodeComponentReference,
  dimensions: Record<string, string>,
  size: string | undefined,
): void => {
  const issue = invalidChipAxes(reference);
  if (issue) throw new UiCodeSelectionError(issue);
  if (size && !reference.sizes.includes(size)) {
    throw new UiCodeSelectionError(
      `Unknown size ${size} for ${reference.name}. Choose: ${reference.sizes.join(', ') || '(no size axis)'}.`,
    );
  }
  for (const [axis, value] of Object.entries(dimensions)) {
    const values = reference.dimensionValues[axis];
    if (!values) {
      throw new UiCodeSelectionError(
        `Unknown dimension ${axis} for ${reference.name}. Choose: ${reference.dimensions.join(', ') || '(no dimensions)'}.`,
      );
    }
    if (!values.includes(value)) {
      throw new UiCodeSelectionError(
        `Unknown ${axis}=${value} for ${reference.name}. Choose: ${values.join(', ')}.`,
      );
    }
  }
  if (
    // A selector on a single axis can override just one value. Others retain the base styles.
    reference.dimensions.length > 1 &&
    Object.keys(dimensions).length === reference.dimensions.length &&
    reference.variantSelectors.some(
      (selector) => parseComponentSelector(selector)?.size === reference.dimensions.length,
    ) &&
    !reference.variantSelectors.some((selector) => matchesSelection(selector, dimensions))
  ) {
    throw new UiCodeSelectionError(
      `Unsupported combination for ${reference.name}: ${Object.entries(dimensions)
        .map(([axis, value]) => `${axis}=${value}`)
        .join(', ')}. Inspect variantSelectors with show ${reference.name}.`,
    );
  }
};

export const resolveDimensions = (
  reference: UiCodeComponentReference,
  dimensions: Record<string, string>,
  inputs: Record<string, string>,
): Record<string, string> => {
  if (reference.name !== 'markdown') return dimensions;
  const allowed = reference.dimensionValues.tag ?? [];
  const inputTag = inputs.tag;
  if (inputTag && dimensions.tag && inputTag !== dimensions.tag) {
    throw new UiCodeSelectionError(
      `Conflicting Markdown tag selections: dimension tag=${dimensions.tag}, input tag=${inputTag}.`,
    );
  }
  if (inputTag && !allowed.includes(inputTag)) {
    throw new UiCodeSelectionError(
      `Unsupported Markdown tag=${inputTag}. Choose: ${allowed.join(', ') || '(no tag axis)'}.`,
    );
  }
  const tag =
    dimensions.tag ?? inputTag ?? (allowed.includes('paragraph') ? 'paragraph' : allowed[0]);
  if (tag !== 'image' && (inputs.src !== undefined || inputs.alt !== undefined)) {
    throw new UiCodeSelectionError(
      `Markdown src and alt inputs require tag=image; selected tag=${tag ?? '(none)'}.`,
    );
  }
  return tag ? { ...dimensions, tag } : dimensions;
};

export const checkSupportedProps = (
  reference: UiCodeComponentReference,
  api: NonNullable<UiCodeApiManifest['components'][string]>,
  size: string | undefined,
  dimensions: Record<string, string>,
): void => {
  const collision = Object.keys(dimensions).find((key) => api.props?.[key]?.type !== undefined);
  if (collision)
    throw new UiCodeSelectionError(
      `The ${collision} axis conflicts with the ${api.props?.[collision]?.type} ${api.exportName} prop. Rename the project axis.`,
    );
  const special = ['Markdown', 'CharacterCount', 'Icon', 'Typography', 'NotificationProvider'];
  if (!special.includes(api.exportName)) return;
  if (size) {
    throw new UiCodeSelectionError(
      `${reference.name} code template does not support size=${size}; this public API does not receive a contract size.`,
    );
  }
  const unsupportedAxes = Object.keys(dimensions).filter(
    (axis) => api.exportName !== 'Markdown' || axis !== 'tag',
  );
  if (unsupportedAxes.length) {
    throw new UiCodeSelectionError(
      `${reference.name} code template does not support contract axes: ${unsupportedAxes.join(', ')}.`,
    );
  }
};

function validateWholeNumber(key: string, value: string) {
  if (!/^(0|[1-9]\d*)$/.test(value) || Number(value) > 2147483647)
    throw new UiCodeSelectionError(
      key === 'openDelay'
        ? `Expected ${key} in milliseconds (0–2147483647).`
        : `Expected a whole number for ${key} (0–2147483647).`,
    );
}

export const validatePublicProps = (
  reference: UiCodeComponentReference,
  api: NonNullable<UiCodeApiManifest['components'][string]>,
  props: Record<string, string>,
): void => {
  for (const [key, value] of Object.entries(props)) {
    if (
      reference.name === 'typography' &&
      key === 'preset' &&
      reference.publicProps?.preset?.values.includes(value)
    )
      continue;
    const allowed =
      key === 'size' || reference.dimensions.includes(key) ? undefined : api.props?.[key]?.values;
    if (allowed && api.props?.[key]?.type === 'number') {
      validateWholeNumber(key, value);
      continue;
    }
    if (!allowed?.includes(value)) {
      const custom = api.props?.[key]?.acceptsCustom
        ? ' Custom object values require manual component code.'
        : '';
      throw new UiCodeSelectionError(
        `Unsupported public prop ${key}=${value} for ${reference.name}. Choose: ${allowed?.join(', ') ?? '(inspect publicProps in context)'}.${custom}`,
      );
    }
  }
};

export const validatePartProps = (
  reference: UiCodeComponentReference,
  api: NonNullable<UiCodeApiManifest['components'][string]>,
  partProps: Record<string, Record<string, string>>,
): void => {
  for (const [part, props] of Object.entries(partProps)) {
    if (!api.parts.includes(part))
      throw new UiCodeSelectionError(`Unknown part ${part} for ${reference.name}.`);
    for (const [key, value] of Object.entries(props)) {
      if (
        part === actionTextPart(reference.name) &&
        key === 'preset' &&
        reference.partProps?.[part]?.preset?.values.includes(value)
      )
        continue;
      const itemSize =
        reference.name === 'list' &&
        part === 'Item' &&
        key === 'size' &&
        api.parts.includes('Item.Title');
      const chip =
        reference.name === 'chips' &&
        part === 'Item' &&
        (key === 'size' || key === 'intent') &&
        api.parts.includes('Item');
      if (api.partProps?.[part]?.[key]?.type === 'number') {
        validateWholeNumber(`${part}.${key}`, value);
        continue;
      }
      const allowed =
        chip || itemSize
          ? reference.partProps?.Item?.[key]?.values
          : api.partProps?.[part]?.[key]?.values;
      if (!allowed?.includes(value))
        throw new UiCodeSelectionError(
          `Unsupported part prop ${part}.${key}=${value} for ${reference.name}. Choose: ${allowed?.join(', ') ?? '(inspect partProps in context)'}.`,
        );
    }
  }
};

export const verifyEmittedPublicProps = (
  reference: UiCodeComponentReference,
  props: Record<string, string>,
  code: string,
): void => {
  for (const [key, value] of Object.entries(props)) {
    if (
      value === 'true' &&
      code.split(/\s+/).some((token) => token === key || token.startsWith(`${key}>`))
    )
      continue;
    if (!code.includes(`${key}=${JSON.stringify(value)}`) && !code.includes(`${key}={${value}}`)) {
      throw new UiCodeSelectionError(
        `Public prop ${key} cannot be applied by the ${reference.name} code template.`,
      );
    }
  }
};

function validateExampleProps(
  name: string,
  parts: readonly string[],
  props: Record<string, Record<string, string>>,
  publicProps: Record<string, string>,
  example?: string,
) {
  if (
    parts.length > 0 &&
    ['input', 'inline-input', 'textarea'].includes(name) &&
    ['unit-render-props', 'currency-render-props'].includes(example ?? '')
  )
    throw new UiCodeSelectionError('Render props examples include both symbol slots already.');
  if (
    publicProps.symbolPlacement &&
    !['unit', 'currency', 'unit-render-props', 'currency-render-props'].includes(example ?? '')
  )
    throw new UiCodeSelectionError(
      'Choose the unit or currency example to position a formatted symbol.',
    );
  const textPart = actionTextPart(name);
  if (textPart && parts.includes('Icon') && props[textPart]?.preset)
    throw new UiCodeSelectionError(
      `Choose a text composition to use ${textPart}.preset instead of Icon alone.`,
    );
  if (name === 'select' && example === 'item-loading' && props.Item?.loading !== undefined)
    throw new UiCodeSelectionError('The item-loading example already sets Select.Item.loading.');
}

export const validateParts = (
  reference: UiCodeComponentReference,
  api: NonNullable<UiCodeApiManifest['components'][string]>,
  selectedParts: readonly string[],
  partProps: Record<string, Record<string, string>>,
  manifest: UiCodeApiManifest,
  publicProps: Record<string, string>,
  example?: string,
): void => {
  validateExampleProps(reference.name, selectedParts, partProps, publicProps, example);
  if (api.parts.length && !api.parts.includes('Root')) {
    throw new UiCodeSelectionError(
      `${api.exportName} has no public Root part in the API manifest. Choose another component.`,
    );
  }
  if (reference.name === 'field') {
    const allowed = fieldPartOptions(example);
    for (const part of selectedParts) {
      const [family, slot] = part.split('.');
      const key = family === 'InlineInput' ? 'inline-input' : family.toLowerCase();
      const source = slot ? manifest.components[key] : api;
      if (!allowed.includes(part) || !source?.parts.includes(slot || part))
        throw new UiCodeSelectionError(
          `Unsupported field part ${part}. Choose: ${allowed.join(', ')}.`,
        );
    }
    return;
  }
  for (const part of selectedParts) {
    if (!api.parts.includes(part) || part === 'Root') {
      throw new UiCodeSelectionError(
        `Unsupported part ${part} for ${reference.name}. Choose: ${api.parts.filter((name) => name !== 'Root').join(', ') || '(no verified parts)'}.`,
      );
    }
  }
  checkParts(reference.name, api.parts, selectedParts);
};
