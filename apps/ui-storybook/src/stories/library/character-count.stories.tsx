import type { Meta, StoryObj } from '@storybook/react-vite';
import { renderFieldOptions, renderFieldVariant } from './internal/field-renderers';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Character Count'),
  title: 'Compositions/Character Count',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => renderFieldVariant('Character Count', args as RuntimeVariant),
};

export const Options: Story = {
  render: () => renderFieldOptions('Character Count'),
};
