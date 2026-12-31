import { Box, Flex, Loader } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { LoaderExample } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Loader'),
  title: 'Primitives/Loader',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <LoaderExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Loader">{(variant) => <LoaderExample variant={variant} />}</VariantMatrix>
  ),
};

export const StrokeSizes: Story = {
  render: () => (
    <Flex alignItems="center" gap={32}>
      {[12, 16, 28, 48].map((size) => (
        <Box as="figure" key={size} display="grid" justifyItems="center" gap={16}>
          <Loader.Root width={size} height={size} variant="tone" tone="brand" aria-hidden="true">
            <Loader.Track />
            <Loader.Indicator />
          </Loader.Root>
          <figcaption>{size}px · 4px stroke</figcaption>
        </Box>
      ))}
    </Flex>
  ),
};
