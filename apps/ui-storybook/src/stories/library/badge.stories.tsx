import type { Meta, StoryObj } from '@storybook/react-vite';
import { BadgeExample } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Badge'),
  title: 'Primitives/Badge',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <BadgeExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Badge">{(variant) => <BadgeExample variant={variant} />}</VariantMatrix>
  ),
};

export const OptionalParts: Story = {
  render: (args) => <BadgeExample variant={args} decorated />,
};
