import type { Meta, StoryObj } from '@storybook/react-vite';
import { FlexButtonExample } from './internal/action-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Flex Button'),
  title: 'Primitives/Flex Button',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <FlexButtonExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Flex Button">
      {(variant) => <FlexButtonExample variant={variant} />}
    </VariantMatrix>
  ),
};

export const OptionalParts: Story = {
  render: (args) => <FlexButtonExample variant={args} decorated />,
};
