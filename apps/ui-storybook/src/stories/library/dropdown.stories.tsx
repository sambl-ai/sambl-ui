import type { Meta, StoryObj } from '@storybook/react-vite';
import { DropdownExample } from './internal/dropdown-examples';
import { libraryMeta, type RuntimeVariant } from './internal/variant-grid';

const meta = {
  ...libraryMeta('Dropdown'),
  title: 'Compositions/Dropdown',
  parameters: {
    docs: {
      description: {
        component:
          'Dropdown is an action menu: Trigger opens it, Item invokes an action. Select is a separate value picker with native form submission. Both support keyboard navigation and Escape.',
      },
    },
  },
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: () => <DropdownExample />,
};
