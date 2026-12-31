import type { Meta, StoryObj } from '@storybook/react-vite';
import { CheckboxExample } from './internal/selection-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Checkbox', ['State', 'Is Checked']),
  title: 'Primitives/Checkbox',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <CheckboxExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Checkbox" ignoredAxes={['State', 'Is Checked']}>
      {(variant) => <CheckboxExample variant={variant} />}
    </VariantMatrix>
  ),
};
