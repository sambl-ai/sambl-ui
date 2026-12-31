import type { Meta, StoryObj } from '@storybook/react-vite';
import { ToastExample, type ToastPlacement } from './internal/notification-examples';
import { VariantCase, VariantGrid } from './internal/variant-grid';

const placements: ToastPlacement[] = [
  'top',
  'top-start',
  'top-end',
  'bottom',
  'bottom-start',
  'bottom-end',
];
const meta = {
  title: 'Compositions/Notification Provider',
  argTypes: {
    placement: {
      name: 'createToaster.placement',
      control: 'select',
      options: placements,
      description: 'NotificationProvider receives the toaster created with these options.',
      table: { category: 'Toaster configuration' },
    },
  },
  args: { placement: 'bottom-end' },
} satisfies Meta<{ placement: ToastPlacement }>;
export default meta;
type Story = StoryObj<{ placement: ToastPlacement }>;

export const Playground: Story = {
  render: ({ placement }) => <ToastExample placement={placement} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {placements.map((placement) => (
        <VariantCase key={placement} label={`Placement: ${placement}`}>
          <ToastExample placement={placement} />
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};
