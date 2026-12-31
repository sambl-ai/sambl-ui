import type { Meta, StoryObj } from '@storybook/react-vite';
import { SwitchExample } from './internal/selection-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Switch', ['State', 'Is On']),
  title: 'Primitives/Switch',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <SwitchExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Switch" ignoredAxes={['State', 'Is On']}>
      {(variant) => <SwitchExample variant={variant} />}
    </VariantMatrix>
  ),
};
