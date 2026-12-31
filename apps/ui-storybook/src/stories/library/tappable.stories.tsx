import type { Meta, StoryObj } from '@storybook/react-vite';
import { TappableExample } from './internal/action-examples';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Tappable'),
  title: 'Primitives/Tappable',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <TappableExample variant={args} />,
};
