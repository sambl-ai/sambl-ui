import { Field, Input } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { clearAction } from './library/internal/field-examples';

const meta = {
  title: 'Primitives/Input/Mask',
  parameters: {
    docs: {
      description: {
        component:
          'Input.Root, InlineInput.Root and Textarea.Root accept a mask. Use 9 for a digit, A for a letter, and * for either. Pattern examples show the exact format as the empty placeholder. With showMask, the remaining slots keep those characters while typing. Numeric examples are under Input / Number formats.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const DateAndCode: Story = {
  render: () => (
    <div className="story-form">
      <Field.Root size="600">
        <Field.Label>Date</Field.Label>
        <Field.Control>
          <Input.Root mask="99/99/9999" placeholder="99/99/9999" inputMode="numeric" />
        </Field.Control>
        <Field.SupportingStart>Enter a date using eight digits.</Field.SupportingStart>
      </Field.Root>
      <Field.Root size="600">
        <Field.Label>Code</Field.Label>
        <Field.Control>
          <Input.Root mask="AA-9999" showMask placeholder="AA-9999" />
        </Field.Control>
      </Field.Root>
      <Field.Root size="600">
        <Field.Label>Phone</Field.Label>
        <Field.Control>
          <Input.Root type="tel" mask="+9 999 999 99 99" placeholder="+9 999 999 99 99" />
        </Field.Control>
      </Field.Root>
    </div>
  ),
};

export const RemainingDigits: Story = {
  render: () => (
    <Input.Root
      aria-label="Reference"
      defaultValue="55"
      inputMode="numeric"
      mask="9999.99.9999"
      placeholder="9999.99.9999"
      showMask
    >
      <Input.ClearTrigger>Clear</Input.ClearTrigger>
    </Input.Root>
  ),
};

export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <Field.Root>
        <Field.Label>Access code</Field.Label>
        <Field.Control>
          <Input.Root mask="999-999" placeholder="999-999" value={value} onValueChange={setValue}>
            {clearAction('Clear input')}
          </Input.Root>
        </Field.Control>
      </Field.Root>
    );
  },
};
