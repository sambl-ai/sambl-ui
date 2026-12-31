import type { Meta, StoryObj } from '@storybook/react-vite';
import { TabExample, TabsExample } from './internal/selection-examples';
import { libraryMeta, VariantMatrix } from './internal/variant-grid';

const meta = { ...libraryMeta('Tabs'), title: 'Compositions/Tabs' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { render: TabsExample };

export const Sizes: Story = {
  render: () => (
    <VariantMatrix name="Tab" ignoredAxes={['State', 'Is Selected']}>
      {(variant) => <TabExample variant={variant} />}
    </VariantMatrix>
  ),
};
