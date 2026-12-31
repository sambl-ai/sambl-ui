import { Field, InlineInput, Input } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PasswordExample, SearchExample } from './library/internal/field-examples';

const meta = {
  title: 'Compositions/Field/Examples',
  parameters: {
    docs: {
      description: {
        component:
          'Field.Control передаёт состояние поля в Input, InlineInput и Textarea. Подпись и пояснение связаны с самим элементом ввода.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const FieldFamilies: Story = {
  render: () => (
    <div className="story-form">
      <InlineInput.Root
        size="600"
        as="input"
        aria-label="Inline amount"
        type="number"
        placeholder="Amount"
      />

      <Field.Root>
        <Field.Label>Phone</Field.Label>
        <Field.Control>
          <Input.Root
            type="tel"
            name="phone"
            inputMode="tel"
            autoComplete="tel"
            mask="+9 999 999 99 99"
            placeholder="+9 999 999 99 99"
          />
        </Field.Control>
        <Field.SupportingStart>Include your country code.</Field.SupportingStart>
      </Field.Root>
      <PasswordExample />
      <SearchExample />
    </div>
  ),
};
