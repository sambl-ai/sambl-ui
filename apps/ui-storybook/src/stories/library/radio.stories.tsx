import type { Meta, StoryObj } from '@storybook/react-vite';
import { RadioExample } from './internal/selection-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Radio', ['State', 'Is Checked']),
  title: 'Primitives/Radio',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <RadioExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Radio" ignoredAxes={['State', 'Is Checked']}>
      {(variant) => <RadioExample variant={variant} />}
    </VariantMatrix>
  ),
};
