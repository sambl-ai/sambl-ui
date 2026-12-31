import type { Meta, StoryObj } from '@storybook/react-vite';
import { TooltipExample } from './internal/feedback-examples';

const meta = { title: 'Compositions/Tooltip' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: () => <TooltipExample /> };

export const CustomContent: Story = { render: () => <TooltipExample variant="Custom" /> };
