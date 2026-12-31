import type { TokenLeaf } from './contracts';
export type ComponentStyleSection = 'size' | 'theme';
export type ComponentStyleDefinition = {
  group: 'Color' | 'Typography' | 'Effects' | 'Border' | 'Dimensions' | 'Spacing';
  css: readonly string[];
  types: readonly Exclude<TokenLeaf['type'], 'modes'>[];
  initial: Exclude<TokenLeaf, { type: 'modes' }>;
  unit: 'px' | 'ms' | '';
  sections: readonly ComponentStyleSection[];
};

const lengthStyle = (
  group: ComponentStyleDefinition['group'],
  css: string[],
  value = 0,
): ComponentStyleDefinition => ({
  group,
  css,
  types: ['number', 'string'],
  initial: { type: 'number', value },
  unit: 'px',
  sections: ['size', 'theme'],
});
const colorStyle = (css: string): ComponentStyleDefinition => ({
  group: 'Color',
  css: [css],
  types: ['color'],
  initial: { type: 'color', value: '#000000' },
  unit: '',
  sections: ['size', 'theme'],
});

/** Built-in component layer properties. Project helpers can be mapped separately by a recipe. */
const definitions = {
  'background-color': colorStyle('backgroundColor'),
  'border-color': colorStyle('borderColor'),
  'corner-radius': lengthStyle('Border', ['borderRadius']),
  'border-radius': lengthStyle('Border', ['borderRadius']),
  'border-radius-top': lengthStyle('Border', ['borderTopLeftRadius', 'borderTopRightRadius']),
  'border-radius-bottom': lengthStyle('Border', [
    'borderBottomLeftRadius',
    'borderBottomRightRadius',
  ]),
  'border-top-left-radius': lengthStyle('Border', ['borderTopLeftRadius']),
  'border-top-right-radius': lengthStyle('Border', ['borderTopRightRadius']),
  'border-width': lengthStyle('Border', ['borderWidth']),
  'box-shadow': {
    group: 'Effects',
    css: ['boxShadow'],
    types: ['box-shadow'],
    initial: {
      type: 'box-shadow',
      value: { 'offset-x': '0px', 'offset-y': '0px', color: '#000000' },
    },
    unit: '',
    sections: ['size', 'theme'],
  },
  'caret-color': colorStyle('caretColor'),
  color: colorStyle('color'),
  'outline-color': colorStyle('outlineColor'),
  'outline-width': lengthStyle('Border', ['outlineWidth']),
  'content-color': colorStyle('color'),
  'default-width': lengthStyle('Dimensions', ['width']),
  duration: {
    group: 'Effects',
    css: ['transitionDuration'],
    types: ['timing'],
    initial: { type: 'timing', value: 0 },
    unit: 'ms',
    sections: ['size', 'theme'],
  },
  easing: {
    group: 'Effects',
    css: ['transitionTimingFunction'],
    types: ['string'],
    initial: { type: 'string', value: 'linear' },
    unit: '',
    sections: ['size', 'theme'],
  },
  'font-family': {
    group: 'Typography',
    css: ['fontFamily'],
    types: ['string'],
    initial: { type: 'string', value: 'system-ui' },
    unit: '',
    sections: ['size', 'theme'],
  },
  'font-size': lengthStyle('Typography', ['fontSize'], 16),
  'font-style': {
    group: 'Typography',
    css: ['fontStyle'],
    types: ['string'],
    initial: { type: 'string', value: 'normal' },
    unit: '',
    sections: ['size', 'theme'],
  },
  'font-weight': {
    group: 'Typography',
    css: ['fontWeight'],
    types: ['number', 'string'],
    initial: { type: 'number', value: 400 },
    unit: '',
    sections: ['size', 'theme'],
  },
  gap: lengthStyle('Spacing', ['gap']),
  height: lengthStyle('Dimensions', ['height']),
  inset: lengthStyle('Dimensions', ['inset']),
  'letter-spacing': lengthStyle('Typography', ['letterSpacing']),
  'line-height': lengthStyle('Typography', ['lineHeight'], 24),
  'max-width': lengthStyle('Dimensions', ['maxWidth']),
  'min-height': lengthStyle('Dimensions', ['minHeight']),
  'min-size': lengthStyle('Dimensions', ['minWidth', 'minHeight']),
  'min-width': lengthStyle('Dimensions', ['minWidth']),
  opacity: {
    group: 'Effects',
    css: ['opacity'],
    types: ['number'],
    initial: { type: 'number', value: 1 },
    unit: '',
    sections: ['size', 'theme'],
  },
  padding: lengthStyle('Spacing', ['padding']),
  'padding-block': lengthStyle('Spacing', ['paddingBlock']),
  'padding-block-end': lengthStyle('Spacing', ['paddingBlockEnd']),
  'padding-block-start': lengthStyle('Spacing', ['paddingBlockStart']),
  'padding-inline': lengthStyle('Spacing', ['paddingInline']),
  'padding-inline-end': lengthStyle('Spacing', ['paddingInlineEnd']),
  'padding-inline-start': lengthStyle('Spacing', ['paddingInlineStart']),
  size: lengthStyle('Dimensions', ['width', 'height']),
  transform: {
    group: 'Effects',
    css: ['transform'],
    types: ['transform'],
    initial: { type: 'transform', value: { scale: 1 } },
    unit: '',
    sections: ['size', 'theme'],
  },
  width: lengthStyle('Dimensions', ['width']),
  'margin-block': lengthStyle('Spacing', ['marginBlock']),
  'margin-inline': lengthStyle('Spacing', ['marginInline']),
} satisfies Record<string, ComponentStyleDefinition>;

export const componentStyleProperties = Object.keys(definitions);

export function componentStyleDefinition(
  property: string,
  layer?: string,
): ComponentStyleDefinition | undefined {
  // label.size and label.style identify a typography preset in the shared contract.
  if (layer === 'label' && property === 'size') return undefined;
  return Object.hasOwn(definitions, property)
    ? definitions[property as keyof typeof definitions]
    : undefined;
}
