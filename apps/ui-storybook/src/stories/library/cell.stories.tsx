import type { Meta, StoryObj } from '@storybook/react-vite';
import { cellPreview } from './internal/list-previews';
import {
  contractVariants,
  libraryMeta,
  type RuntimeVariant,
  VariantCase,
  VariantGrid,
  variantLabel,
} from './internal/variant-grid';

const meta = {
  ...libraryMeta('Cell', ['Variant', 'Addon Size']),
  title: 'Compositions/Cell',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => cellPreview(args),
};

export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Cell').map((variant) => (
        <VariantCase
          key={variantLabel(variant)}
          label={variantLabel(variant, ['Variant', 'Addon Size'])}
        >
          {cellPreview(variant)}
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};

export const WithAddons: Story = {
  render: () => cellPreview({ Size: 'Large', Variant: 'Default', 'Addon Size': 'Medium' }, true),
};
