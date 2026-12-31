import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChipsExample } from './internal/selection-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Chips'),
  title: 'Compositions/Chips',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <ChipsExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Chips">{(variant) => <ChipsExample variant={variant} />}</VariantMatrix>
  ),
};
