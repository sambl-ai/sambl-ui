import type { Meta, StoryObj } from '@storybook/react-vite';
import { PopupExample } from './internal/feedback-examples';

const meta = { title: 'Compositions/Popup' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: () => <PopupExample /> };
