import type { Meta, StoryObj } from '@storybook/react-vite';
import { SegmentedControlExample } from './internal/selection-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Segmented Control', ['Segments']),
  title: 'Compositions/Segmented Control',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <SegmentedControlExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Segmented Control" ignoredAxes={['Segments']}>
      {(variant) => <SegmentedControlExample variant={variant} />}
    </VariantMatrix>
  ),
};
