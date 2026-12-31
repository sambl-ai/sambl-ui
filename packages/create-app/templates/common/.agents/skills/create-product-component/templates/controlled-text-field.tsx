import { Field, Input } from '@sambl/ui';
import type { ChangeEventHandler } from 'react';

export interface ControlledTextFieldProps {
  label: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  disabled?: boolean;
  readOnly?: boolean;
}

export function ControlledTextField({
  label,
  value,
  onChange,
  disabled = false,
  readOnly = false,
}: ControlledTextFieldProps) {
  return (
    <Field.Root>
      <Field.Label>{label}</Field.Label>
      <Field.Control>
        <Input.Root value={value} onChange={onChange} disabled={disabled} readOnly={readOnly} />
      </Field.Control>
    </Field.Root>
  );
}
