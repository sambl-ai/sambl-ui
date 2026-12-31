import type { Meta, StoryObj } from '@storybook/react-vite';
import { SnackbarExample, type SnackbarIntent } from './internal/notification-examples';
import {
  contractVariants,
  libraryMeta,
  type RuntimeVariant,
  VariantCase,
  VariantGrid,
  variantLabel,
  variantValue,
} from './internal/variant-grid';

const meta = {
  ...libraryMeta('Snackbar'),
  title: 'Primitives/Snackbar',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<RuntimeVariant>;

export const Playground: Story = {
  render: (args: RuntimeVariant) => (
    <SnackbarExample intent={variantValue(args.Intent) as SnackbarIntent} />
  ),
};
export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Snackbar').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
          <SnackbarExample intent={variantValue(variant.Intent) as SnackbarIntent} />
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};
