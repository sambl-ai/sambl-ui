import type { Meta, StoryObj } from '@storybook/react-vite';
import { LinkExample } from './internal/action-examples';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Link'),
  title: 'Primitives/Link',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <LinkExample variant={args} />,
};
