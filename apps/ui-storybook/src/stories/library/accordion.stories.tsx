import type { Meta, StoryObj } from '@storybook/react-vite';
import { accordionPreview } from './internal/navigation-previews';

const meta = {
  title: 'Compositions/Accordion',
  parameters: {
    docs: {
      description: {
        component:
          'Click the trigger or focus it and press Enter or Space. Accordion.IndicatorButton is the visual indicator inside the Ark Accordion trigger; open state belongs to Accordion.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: () => accordionPreview(),
};
