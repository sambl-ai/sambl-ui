import type { Meta, StoryObj } from '@storybook/react-vite';
import { breadcrumbsPreview } from './internal/navigation-previews';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Breadcrumbs'),
  title: 'Compositions/Breadcrumbs',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: () => breadcrumbsPreview(),
};
