'use client';

import { EyeIcon, EyeSlashIcon } from '@sambl/icons';
import { Button, Field, Input } from '@sambl/ui';
import { useId } from 'react';
import type { ChangeEventHandler } from 'react';

export interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string;
}

export function PasswordField({
  label,
  value,
  onChange,
  visible,
  onVisibleChange,
  disabled = false,
  readOnly = false,
  error,
}: PasswordFieldProps) {
  const controlId = useId();
  const errorId = useId();

  return (
    <Field.Root invalid={Boolean(error)} disabled={disabled} readOnly={readOnly}>
      <Field.Label htmlFor={controlId}>{label}</Field.Label>
      <Field.Control>
        <Input.Root
          id={controlId}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        >
          <Input.AddonEnd>
            <Button.Root
              type="button"
              size="200"
              variant="secondary"
              intent="neutral"
              disabled={disabled}
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible}
              onClick={() => onVisibleChange(!visible)}
            >
              <Button.Icon>{visible ? <EyeSlashIcon /> : <EyeIcon />}</Button.Icon>
            </Button.Root>
          </Input.AddonEnd>
        </Input.Root>
      </Field.Control>
      {error ? <span id={errorId}>{error}</span> : null}
    </Field.Root>
  );
}
