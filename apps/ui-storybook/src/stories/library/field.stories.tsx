import { CharacterCount, Field, InlineInput, Input, Textarea } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ControlledFieldExample, PasswordExample, SearchExample } from './internal/field-examples';
import { renderFieldOptions, renderFieldVariant } from './internal/field-renderers';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Field'),
  title: 'Compositions/Field',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => renderFieldVariant('Field', args as RuntimeVariant),
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Field">{(variant) => renderFieldVariant('Field', variant)}</VariantMatrix>
  ),
};

export const Options: Story = {
  render: () => renderFieldOptions('Field'),
};

export const TextareaExample: Story = {
  render: () => (
    <Field.Root>
      <Field.Label>Description</Field.Label>
      <Field.Control>
        <Textarea.Root
          placeholder="Describe your idea"
          maxRows={5}
          defaultValue="A short description"
          maxLength={1000}
        />
      </Field.Control>
      <Field.Supporting>
        <Field.SupportingStart>Keep it concise</Field.SupportingStart>
        <Field.SupportingEnd>
          <CharacterCount />
        </Field.SupportingEnd>
      </Field.Supporting>
    </Field.Root>
  ),
};

export const Inline: Story = {
  render: () => (
    <Field.Root size="600">
      <Field.Label>Amount</Field.Label>
      <Field.Control>
        <InlineInput.Root placeholder="Amount" inputMode="decimal" />
      </Field.Control>
    </Field.Root>
  ),
};

export const Password: Story = {
  render: (args) => <PasswordExample size={(args as RuntimeVariant).Size} />,
};
export const Search: Story = {
  render: (args) => <SearchExample size={(args as RuntimeVariant).Size} />,
};
export const SearchLoading: Story = {
  render: (args) => <SearchExample loading size={(args as RuntimeVariant).Size} />,
};

export const ControlledValue: Story = {
  render: () => <ControlledFieldExample />,
};

export const Unit: Story = {
  render: () => (
    <Field.Root>
      <Field.LabelRow>
        <Field.Label>Room temperature</Field.Label>
      </Field.LabelRow>
      <Field.Control>
        <Input.Root
          locale="en-US"
          inputMode="decimal"
          defaultValue="20"
          mask={{ style: 'unit', unit: 'celsius' }}
        >
          <Input.AddonEnd />
        </Input.Root>
      </Field.Control>
    </Field.Root>
  ),
};
