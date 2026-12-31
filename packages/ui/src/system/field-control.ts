import { useFieldContext } from '@ark-ui/react/field';
import { type AriaAttributes, type ComponentProps, createContext, useContext } from 'react';
import { useSyncFieldValue } from './field-value-context';
import type { VariantValues } from './responsive-recipes';

export type ControlDefaults = AriaAttributes &
  Pick<
    ComponentProps<'input'>,
    | 'name'
    | 'placeholder'
    | 'autoComplete'
    | 'autoFocus'
    | 'inputMode'
    | 'maxLength'
    | 'minLength'
    | 'tabIndex'
  >;
export type ControlState = {
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  size?: VariantValues[string];
};
export const ControlOverrides = createContext<ControlState & { defaults?: ControlDefaults }>({});

export function useControlStates(props: Omit<ControlState, 'size'> & AriaAttributes) {
  const field = useFieldContext();
  const overrides = useContext(ControlOverrides);
  const aria = props['aria-invalid'];
  const invalid =
    props.invalid ??
    (aria === undefined
      ? (overrides.invalid ?? field?.invalid)
      : aria !== false && aria !== 'false');
  return {
    invalid,
    disabled: props.disabled ?? overrides.disabled ?? field?.disabled,
    readOnly: props.readOnly ?? overrides.readOnly ?? field?.readOnly,
    required: props.required ?? overrides.required ?? field?.required,
  };
}

export function useControlProps(
  props: Omit<ControlState, 'size'> & AriaAttributes & { id?: string },
  kind: 'input' | 'textarea' = 'input',
) {
  const field = useFieldContext();
  useSyncFieldValue();
  const { defaults } = useContext(ControlOverrides);
  const context = kind === 'input' ? field?.getInputProps() : field?.getTextareaProps();
  const merged = { ...defaults, ...props };
  const { invalid, ...states } = useControlStates(merged);
  const { invalid: _invalid, ...forwarded } = merged;
  const description = [
    ...new Set([context?.['aria-describedby'], merged['aria-describedby']].filter(Boolean)),
  ].join(' ');
  return {
    ...forwarded,
    ...states,
    id: props.id ?? context?.id,
    'aria-describedby': description || undefined,
    'aria-errormessage':
      merged['aria-errormessage'] ?? (invalid ? context?.['aria-errormessage'] : undefined),
    'aria-invalid': merged['aria-invalid'] ?? (invalid || undefined),
    'data-invalid': invalid ? '' : undefined,
    'data-disabled': states.disabled ? '' : undefined,
    'data-readonly': states.readOnly ? '' : undefined,
    'data-required': states.required ? '' : undefined,
    ...(context ? { 'data-scope': 'field', 'data-part': kind } : {}),
  };
}
