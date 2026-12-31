import type { Meta, StoryObj } from '@storybook/react-vite';
import { selectPreview } from './internal/selection-previews';

const meta = { title: 'Compositions/Select' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;
export const Playground: Story = { render: () => selectPreview() };
export const CustomItem: Story = { render: () => selectPreview('custom') };
export const WithSupportingText: Story = { render: () => selectPreview('detailed') };
