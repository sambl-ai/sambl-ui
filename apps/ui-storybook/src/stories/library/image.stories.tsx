import { Image } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import sampleImage from './image-example.png';
import { contractVariants, VariantCase, VariantGrid, variantLabel } from './internal/variant-grid';

type AspectRatio = '1:1' | '2:3' | '3:2' | '16:9' | 'Custom';

const meta = {
  title: 'Compositions/Image',
  argTypes: {
    aspectRatio: { control: 'select', options: ['1:1', '2:3', '3:2', '16:9', 'Custom'] },
  },
  args: { aspectRatio: '1:1' },
} satisfies Meta<{ aspectRatio: AspectRatio }>;
export default meta;
type Story = StoryObj<typeof meta>;

function Example({ aspectRatio }: { aspectRatio: AspectRatio }) {
  return (
    <Image.Root aspectRatio={aspectRatio}>
      <Image.Img src={sampleImage} alt="Abstract colorful shapes" />
      <Image.Fallback>Loading image</Image.Fallback>
    </Image.Root>
  );
}

export const Playground: Story = {
  render: (args) => (
    <Example aspectRatio={(args as { aspectRatio?: AspectRatio }).aspectRatio ?? '1:1'} />
  ),
};
export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Image').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
          <Example aspectRatio={(variant['Aspect Ratio'] ?? '1:1') as AspectRatio} />
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};
