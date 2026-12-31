import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressExample } from './internal/range-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Progress Bar'),
  title: 'Primitives/Progress',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <ProgressExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Progress Bar">
      {(variant) => <ProgressExample variant={variant} />}
    </VariantMatrix>
  ),
};
