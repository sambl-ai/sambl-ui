import { CharacterCount, Textarea } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { renderFieldOptions, renderFieldVariant } from './internal/field-renderers';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Textarea'),
  title: 'Primitives/Textarea',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => renderFieldVariant('Textarea', args as RuntimeVariant),
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Textarea">
      {(variant) => renderFieldVariant('Textarea', variant)}
    </VariantMatrix>
  ),
};

export const Options: Story = {
  render: () => renderFieldOptions('Textarea'),
};

export const AutoHeight: Story = {
  render: () => (
    <Textarea.Root aria-label="Notes" rows={1} maxRows={5} placeholder="Project notes" />
  ),
};

export const FixedHeight: Story = {
  render: () => <Textarea.Root aria-label="Notes" rows={5} placeholder="Project notes" />,
};

export const WithAddons: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <Textarea.Root
        aria-label="Note"
        maxRows={5}
        maxLength={280}
        placeholder="Add a comment"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      >
        <Textarea.AddonStart>Note</Textarea.AddonStart>

        <Textarea.AddonEnd>
          <CharacterCount count={value.length} total={280} />
        </Textarea.AddonEnd>
      </Textarea.Root>
    );
  },
};

export const ControlledValue: Story = {
  render: () => {
    const [value, setValue] = useState('');
    return (
      <Textarea.Root
        aria-label="Notes"
        maxRows={5}
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    );
  },
};

export const Unit: Story = {
  render: () => (
    <Textarea.Root
      aria-label="Speed in kilometers per hour"
      rows={3}
      locale="en-US"
      inputMode="decimal"
      defaultValue="60"
      mask={{ style: 'unit', unit: 'kilometer-per-hour' }}
      symbolPlacement="end"
    >
      <Textarea.AddonStart alignSelf="flex-start">Speed</Textarea.AddonStart>

      <Textarea.AddonEnd alignSelf="flex-end">{({ intlUnit }) => intlUnit}</Textarea.AddonEnd>
    </Textarea.Root>
  ),
};

export const Masked: Story = {
  render: () => (
    <Textarea.Root aria-label="Access code" mask="AA-9999" showMask placeholder="AA-9999" />
  ),
};
