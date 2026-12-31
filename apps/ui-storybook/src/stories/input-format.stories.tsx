import { Field, InlineInput, Input, type IntlUnit } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const meta = {
  title: 'Primitives/Input/Number formats',
  parameters: {
    docs: {
      description: {
        component:
          'Supply a mask object to format numeric values with Intl.NumberFormat. The unit selector uses Intl.supportedValuesOf("unit"); currency uses an ISO code. Use onNumberChange for the canonical numeric value. A unit or currency symbol can stay in the input or move to a Input addon or InlineInput affix.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const UnitAndCurrency: Story = {
  render: () => {
    const [unit, setUnit] = useState<IntlUnit>('kilobyte');
    return (
      <div className="story-form">
        <label htmlFor="intl-unit">Unit</label>
        <select
          id="intl-unit"
          value={unit}
          onChange={(event) => setUnit(event.currentTarget.value as IntlUnit)}
        >
          {Intl.supportedValuesOf('unit').map((availableUnit) => (
            <option key={availableUnit} value={availableUnit}>
              {availableUnit}
            </option>
          ))}
        </select>
        <Field.Root size="600">
          <Field.Label>Storage</Field.Label>
          <Field.Control>
            <Input.Root
              mask={{ style: 'unit', unit, unitDisplay: 'short' }}
              locale="en-US"
              symbolPlacement="end"
              defaultValue={1536}
            />
          </Field.Control>
        </Field.Root>
        <Field.Root size="600">
          <Field.Label>Price</Field.Label>
          <Field.Control>
            <Input.Root
              mask={{ style: 'currency', currency: 'EUR' }}
              locale="de-DE"
              symbolPlacement="end"
              defaultValue={1234.5}
            />
          </Field.Control>
        </Field.Root>
        <InlineInput.Root
          size="600"
          aria-label="Price in US dollars"
          mask={{ style: 'currency', currency: 'USD' }}
          locale="en-US"
          symbolPlacement="start"
          defaultValue={1234.5}
        />
      </div>
    );
  },
};

export const DecimalAndPattern: Story = {
  render: () => (
    <div className="story-form">
      <InlineInput.Root
        size="600"
        aria-label="Decimal amount"
        mask={{ style: 'decimal', maximumFractionDigits: 2 }}
        locale="fr-FR"
        defaultValue={1234.5}
      />

      <InlineInput.Root size="600" aria-label="Date" mask="99/99/9999" placeholder="99/99/9999" />
    </div>
  ),
};
