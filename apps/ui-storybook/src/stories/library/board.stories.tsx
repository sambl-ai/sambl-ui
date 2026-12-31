import { Board } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Compositions/Board',
  parameters: {
    docs: {
      description: {
        component:
          'Generic vertical container. Items accepts arbitrary content and the surface uses linked overlay, spacing and radius tokens.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const board = () => (
  <Board.Root>
    <Board.Items />
  </Board.Root>
);

export const Playground: Story = { render: board };
