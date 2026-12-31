import type { Meta, StoryObj } from '@storybook/react-vite';
import { ModalExample } from './internal/feedback-examples';

const meta = { title: 'Compositions/Modal' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: () => <ModalExample /> };
