import { Shape } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { contractVariants, VariantCase, VariantGrid, variantLabel } from './internal/variant-grid';

const meta = {
  title: 'Compositions/Shape',
  argTypes: { shape: { control: 'select', options: ['squircle', 'circle', 'rectangle'] } },
  args: { shape: 'squircle' },
} satisfies Meta<{ shape: 'squircle' | 'circle' | 'rectangle' }>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <Shape.Root
      shape={(args as { shape?: 'squircle' | 'circle' | 'rectangle' }).shape ?? 'squircle'}
      color="black"
    />
  ),
};

export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Shape').map((variant) => {
        const shape = (variant.Shape?.toLowerCase() ?? 'squircle') as
          | 'squircle'
          | 'circle'
          | 'rectangle';
        return (
          <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
            <Shape.Root shape={shape} color="black" />
          </VariantCase>
        );
      })}
    </VariantGrid>
  ),
};
