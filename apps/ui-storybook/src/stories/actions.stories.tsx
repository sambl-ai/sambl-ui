import { CheckIcon, PlusIcon } from '@sambl/icons';
import { Chips, FlexButton, Pimple, RichIcon, Tappable, Tooltip } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = { title: 'Components/Actions' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CompoundActions: Story = {
  render: () => (
    <div className="story-stack">
      <div className="story-row">
        <FlexButton.Root size="500" intent="brand">
          <FlexButton.Icon>
            <PlusIcon size={16} />
          </FlexButton.Icon>
          <FlexButton.Content>Create</FlexButton.Content>
        </FlexButton.Root>
        <Tappable aria-label="Add item">
          <PlusIcon size={20} />
        </Tappable>
        <RichIcon.Root>
          <RichIcon.Graphic>
            <CheckIcon size={24} title="Complete" />
          </RichIcon.Graphic>
        </RichIcon.Root>
        <Pimple.Root>
          <Pimple.Label>3</Pimple.Label>
        </Pimple.Root>
      </div>
      <Chips.Root defaultValue={['recent']}>
        <Chips.Item value="recent">
          <Chips.Item.Label>Recent</Chips.Item.Label>
        </Chips.Item>
        <Chips.Item value="popular">
          <Chips.Item.Label>Popular</Chips.Item.Label>
        </Chips.Item>
      </Chips.Root>
      <Tooltip.Panel role="note">
        <Tooltip.Text>A standalone tooltip-content recipe</Tooltip.Text>
        <Tooltip.Compensation aria-hidden="true" />
      </Tooltip.Panel>
    </div>
  ),
};

export const ProductCategories: Story = {
  render: () => (
    <Chips.Root aria-label="Categories" multiple defaultValue={['design', 'books']}>
      <Chips.Item value="design">Design</Chips.Item>
      <Chips.Item value="code">Code</Chips.Item>
      <Chips.Item value="books">Books</Chips.Item>
    </Chips.Root>
  ),
};
