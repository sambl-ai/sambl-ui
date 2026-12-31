import { Box, InlineInput } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { renderFieldOptions, renderFieldVariant } from './internal/field-renderers';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Inline Input'),
  title: 'Primitives/Inline Input',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => renderFieldVariant('Inline Input', args as RuntimeVariant),
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Inline Input">
      {(variant) => renderFieldVariant('Inline Input', variant)}
    </VariantMatrix>
  ),
};

export const Options: Story = {
  render: () => renderFieldOptions('Inline Input'),
};

export const Scaling: Story = {
  render: () => (
    <Box width="min(100%, 20rem)">
      <InlineInput.Root
        size={{ base: '600', md: '500', xl: '400' }}
        aria-label="Project name"
        placeholder="Name"
      />
    </Box>
  ),
};

export const WithoutPlaceholder: Story = {
  render: () => <InlineInput.Root size="600" aria-label="Project name" />,
};

export const Unit: Story = {
  render: () => (
    <InlineInput.Root
      size="600"
      mask={{ style: 'unit', unit: 'kilogram' }}
      locale="en-US"
      aria-label="Weight in kilograms"
      inputMode="decimal"
      placeholder="0"
    />
  ),
};

export const UnitPrefix: Story = {
  render: () => (
    <InlineInput.Root
      size="600"
      aria-label="Weight in kilograms"
      mask={{ style: 'unit', unit: 'kilogram' }}
      locale="en-US"
      symbolPlacement="start"
      defaultValue="100"
    >
      <InlineInput.AddonStart />
    </InlineInput.Root>
  ),
};

export const Masked: Story = {
  render: () => (
    <InlineInput.Root
      size="600"
      aria-label="Access code"
      mask="AA-9999"
      showMask
      placeholder="AA-9999"
    />
  ),
};

export const ControlledValue: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <InlineInput.Root
        aria-label="Project name"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    );
  },
};

export const UnitRenderProps: Story = {
  render: () => (
    <InlineInput.Root
      size="600"
      aria-label="Weight in kilograms"
      locale="en-US"
      defaultValue="2"
      inputMode="decimal"
      mask={{ style: 'unit', unit: 'kilogram', unitDisplay: 'short' }}
    >
      <InlineInput.AddonEnd>{({ intlUnit }) => intlUnit}</InlineInput.AddonEnd>
    </InlineInput.Root>
  ),
};
