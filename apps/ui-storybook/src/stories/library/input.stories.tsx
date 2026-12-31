import { Input } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { renderFieldOptions, renderFieldVariant } from './internal/field-renderers';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Input'),
  title: 'Primitives/Input',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => renderFieldVariant('Input', args as RuntimeVariant),
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Input">{(variant) => renderFieldVariant('Input', variant)}</VariantMatrix>
  ),
};

export const Options: Story = {
  render: () => renderFieldOptions('Input'),
};

export const ControlledValue: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <Input.Root
        aria-label="Project name"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    );
  },
};

export const Unit: Story = {
  render: () => (
    <Input.Root
      aria-label="Volume in liters"
      locale="en-US"
      inputMode="decimal"
      defaultValue="12"
      mask={{ style: 'unit', unit: 'liter' }}
      symbolPlacement="start"
    >
      <Input.AddonStart>{({ intlUnit }) => <strong>{intlUnit}</strong>}</Input.AddonStart>
    </Input.Root>
  ),
};
