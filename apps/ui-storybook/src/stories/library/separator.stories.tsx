import type { Meta, StoryObj } from '@storybook/react-vite';
import { SeparatorExample } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Separator'),
  title: 'Primitives/Separator',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <SeparatorExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Separator">
      {(variant) => <SeparatorExample variant={variant} />}
    </VariantMatrix>
  ),
};
