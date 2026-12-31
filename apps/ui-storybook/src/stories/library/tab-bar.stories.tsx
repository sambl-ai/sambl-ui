import type { Meta, StoryObj } from '@storybook/react-vite';
import { tabBarPreview } from './internal/navigation-previews';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Tab Bar'),
  title: 'Compositions/Tab Bar',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: () => tabBarPreview(),
};
