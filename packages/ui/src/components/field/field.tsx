import { Field as ArkField, useFieldContext } from '@ark-ui/react/field';
import {
  type ComponentProps,
  cloneElement,
  isValidElement,
  type ReactElement,
  useContext,
} from 'react';
import { ClearTrigger } from '../../system/field-clear-trigger';
import { ControlOverrides, useControlProps } from '../../system/field-control';
import { FieldRoot } from '../../system/field-root';
import { useFieldValue } from '../../system/field-value-context';
import { createPart } from '../../system/recipe-parts';
import type { FieldControlProps, FieldSupportingChildren } from './field.types';

const Hint = createPart('shared-field-shell', 'helper', ArkField.HelperText);
const ErrorMessage = createPart('shared-field-shell', 'error', ArkField.ErrorText);

const Row = createPart('shared-field-shell', 'supporting', 'div');
const End = createPart('shared-field-shell', 'supporting-end', 'span');

type SupportingProps<Props> = Omit<Props, 'children'> & {
  /** Pass text or render the field's current value, state and original validation result. */
  children?: FieldSupportingChildren;
};

function useSupportingChildren(children: FieldSupportingChildren) {
  const field = useFieldValue();
  if (typeof children !== 'function') return children;
  return field ? children(field.context) : null;
}

function Supporting({ children, ...props }: SupportingProps<ComponentProps<typeof Row>>) {
  return <Row {...props}>{useSupportingChildren(children)}</Row>;
}

function SupportingStart({ children, ...props }: SupportingProps<ComponentProps<typeof Hint>>) {
  const field = useFieldContext();
  const Start = field?.invalid ? ErrorMessage : Hint;
  return <Start {...props}>{useSupportingChildren(children)}</Start>;
}

function SupportingEnd({ children, ...props }: SupportingProps<ComponentProps<typeof End>>) {
  return <End {...props}>{useSupportingChildren(children)}</End>;
}

type NativeEditor = ComponentProps<'input'> | ComponentProps<'textarea'>;

function NativeControl({ editor }: { editor: ReactElement<NativeEditor> }) {
  const props = useControlProps(editor.props, editor.type === 'textarea' ? 'textarea' : 'input');
  return cloneElement(editor, props);
}

/** Forward defaults to the actual editor even when its root contains actions or addons. */
function Control({
  children,
  disabled,
  readOnly,
  required,
  invalid,
  size,
  ...defaults
}: FieldControlProps) {
  const parent = useContext(ControlOverrides);
  const value = {
    size: size ?? parent.size,
    disabled: disabled ?? parent.disabled,
    readOnly: readOnly ?? parent.readOnly,
    required: required ?? parent.required,
    invalid: invalid ?? parent.invalid,
    defaults: { ...parent.defaults, ...defaults },
  };
  const native =
    isValidElement<NativeEditor>(children) &&
    (children.type === 'input' || children.type === 'textarea');
  return (
    <ControlOverrides value={value}>
      {native ? <NativeControl editor={children} /> : children}
    </ControlOverrides>
  );
}

export const Field = {
  Root: FieldRoot,
  LabelRow: createPart('shared-field-shell', 'label-row', 'div'),
  Label: createPart('shared-field-shell', 'label', ArkField.Label),
  LabelEnd: createPart('shared-field-shell', ['label', 'label-end'], 'span'),
  Control,
  ClearTrigger,
  Supporting,
  SupportingStart,
  SupportingEnd,
};
