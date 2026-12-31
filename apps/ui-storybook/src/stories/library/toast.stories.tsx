import type { Meta, StoryObj } from '@storybook/react-vite';
import { ToastExample } from './internal/notification-examples';

const meta = { title: 'Primitives/Toast' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: () => <ToastExample /> };
