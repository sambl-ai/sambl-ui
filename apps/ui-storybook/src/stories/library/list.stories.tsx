import type { Meta, StoryObj } from '@storybook/react-vite';
import { listItemPreview, listPreview } from './internal/list-previews';
import {
  contractVariants,
  libraryMeta,
  type RuntimeVariant,
  VariantCase,
  VariantGrid,
  variantLabel,
} from './internal/variant-grid';

const meta = {
  ...libraryMeta('List'),
  title: 'Compositions/List',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => listPreview(args),
};

export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('List').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
          {listPreview(variant)}
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};

export const ItemSizes: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('List Item').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
          {listItemPreview(variant)}
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};
