import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonExample } from './internal/action-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Button'),
  title: 'Primitives/Button',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <ButtonExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Button">{(variant) => <ButtonExample variant={variant} />}</VariantMatrix>
  ),
};

export const OptionalParts: Story = {
  render: (args) => <ButtonExample variant={args} decorated />,
};
