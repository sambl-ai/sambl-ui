import type { Meta, StoryObj } from '@storybook/react-vite';
import { PimpleExample } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Pimple'),
  title: 'Primitives/Pimple',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <PimpleExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Pimple">{(variant) => <PimpleExample variant={variant} />}</VariantMatrix>
  ),
};
