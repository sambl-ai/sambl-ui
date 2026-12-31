import { CloseIcon, EyeIcon, EyeSlashIcon, SearchIcon } from '@sambl/icons';
import { Button, CharacterCount, Field, Input } from '@sambl/ui';
import { useState } from 'react';

type FieldExampleProps = { label?: string; testId?: string; size?: string };
const fieldSize = (value?: string) => (value === '400' || value === '500' ? value : '600');

export function clearAction(label: string) {
  return (
    <Field.ClearTrigger asChild>
      <Button.Root aria-label={label} type="button" size="200" intent="neutral" variant="secondary">
        <Button.Icon>
          <CloseIcon aria-hidden="true" />
        </Button.Icon>
      </Button.Root>
    </Field.ClearTrigger>
  );
}

export function PasswordExample({ label = 'Password', testId, size }: FieldExampleProps) {
  const [visible, setVisible] = useState(false);
  const Eye = visible ? EyeSlashIcon : EyeIcon;
  const action = size === '400' ? '100' : size === '500' ? '150' : '200';
  return (
    <Field.Root size={fieldSize(size)} data-testid={testId}>
      <Field.Label>{label}</Field.Label>
      <Field.Control>
        <Input.Root
          type={visible ? 'text' : 'password'}
          placeholder="Password"
          autoComplete="current-password"
        >
          <Input.AddonEnd>
            <Button.Root
              type="button"
              size={action}
              intent="neutral"
              variant="secondary"
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setVisible((previous) => !previous)}
            >
              <Button.Icon>
                <Eye aria-hidden="true" />
              </Button.Icon>
            </Button.Root>
          </Input.AddonEnd>
          {clearAction('Clear password')}
        </Input.Root>
      </Field.Control>
    </Field.Root>
  );
}

export function SearchExample({
  label = 'Search',
  testId,
  size,
  loading,
}: FieldExampleProps & { loading?: boolean }) {
  return (
    <Field.Root size={fieldSize(size)} data-testid={testId}>
      <Field.Label>{label}</Field.Label>
      <Field.Control>
        <Input.Root loading={loading} type="search" placeholder="Search">
          <Input.AddonStart color="colors.content.neutral-secondary">
            <SearchIcon aria-hidden="true" />
          </Input.AddonStart>

          {clearAction('Clear search')}
        </Input.Root>
      </Field.Control>
    </Field.Root>
  );
}

export function ControlledFieldExample() {
  const [value, setValue] = useState('Go');
  const error = value.trim().length < 3 ? new Error('Use at least three characters.') : null;
  return (
    <Field.Root error={error}>
      <Field.Label>Project name</Field.Label>
      <Field.Control maxLength={32}>
        <Input.Root value={value} onChange={(event) => setValue(event.currentTarget.value)}>
          {clearAction('Clear project name')}
        </Input.Root>
      </Field.Control>
      <Field.Supporting>
        <Field.SupportingStart>
          {({ error }) => (error instanceof Error ? error.message : 'Visible to your team.')}
        </Field.SupportingStart>
        <Field.SupportingEnd>
          <CharacterCount />
        </Field.SupportingEnd>
      </Field.Supporting>
    </Field.Root>
  );
}
