import { Skeleton } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Primitives/Skeleton',
  parameters: {
    docs: {
      description: {
        component:
          'Pulsing placeholder. Adjust Root dimensions and Surface radius to match the pending content; reduced-motion users see a static surface.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const skeleton = () => (
  <Skeleton.Root aria-label="Loading" role="status">
    <Skeleton.Surface aria-hidden="true" />
  </Skeleton.Root>
);

export const Playground: Story = { render: skeleton };
