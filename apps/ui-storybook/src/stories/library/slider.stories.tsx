import type { Meta, StoryObj } from '@storybook/react-vite';
import { SliderExample } from './internal/range-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Slider'),
  title: 'Primitives/Slider',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <SliderExample variant={args as RuntimeVariant} />,
};

export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Slider">{(variant) => <SliderExample variant={variant} />}</VariantMatrix>
  ),
};
