import type { Meta, StoryObj } from '@storybook/react-vite';
import { SemanticTextExample } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Semantic Text'),
  title: 'Primitives/Semantic Text',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <SemanticTextExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Semantic Text">
      {(variant) => <SemanticTextExample variant={variant} />}
    </VariantMatrix>
  ),
};
