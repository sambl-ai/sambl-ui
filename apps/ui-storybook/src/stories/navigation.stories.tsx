import { CheckIcon, ChevronDownIcon, PlusIcon } from '@sambl/icons';
import { Accordion, Cell, createListCollection, List, RichIcon, Select, Tabs } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const fruits = createListCollection({
  items: [
    { label: 'Apple', value: 'apple' },
    { label: 'Pear', value: 'pear' },
    { label: 'Orange', value: 'orange' },
  ],
});

const meta = { title: 'Components/Navigation' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const KeyboardPatterns: Story = {
  render: () => (
    <div className="story-stack">
      <Tabs.Root defaultValue="one">
        <Tabs.List aria-label="Example tabs">
          <Tabs.Trigger value="one">Overview</Tabs.Trigger>
          <Tabs.Trigger value="two">Details</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="one">Overview content</Tabs.Content>
        <Tabs.Content value="two">Details content</Tabs.Content>
      </Tabs.Root>
      <Accordion.Root defaultValue={['first']}>
        <Accordion.Item value="first">
          <Accordion.ItemTrigger>
            What is Sambl UI?{' '}
            <Accordion.ItemIndicator>
              <ChevronDownIcon size={16} aria-hidden="true" />
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>
          <Accordion.ItemContent>
            Accessible compound components styled by contract recipes.
          </Accordion.ItemContent>
        </Accordion.Item>
        <Accordion.Item value="second">
          <Accordion.ItemTrigger>
            Where do tokens come from?{' '}
            <Accordion.ItemIndicator>
              <ChevronDownIcon size={16} aria-hidden="true" />
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>
          <Accordion.ItemContent>
            From a generated token contract and Panda configuration.
          </Accordion.ItemContent>
        </Accordion.Item>
      </Accordion.Root>
      <Select.Root collection={fruits}>
        <Select.Label>Fruit</Select.Label>
        <Select.Control>
          <Select.Trigger>
            <Select.ValueText placeholder="Choose a fruit" />
            <Select.Indicator>
              <ChevronDownIcon size={16} aria-hidden="true" />
            </Select.Indicator>
          </Select.Trigger>
        </Select.Control>
        <Select.HiddenSelect />
        <Select.Portal>
          <Select.Positioner>
            <Select.Content>
              {fruits.items.map((fruit) => (
                <Select.Item key={fruit.value} item={fruit}>
                  <Cell.Root size="md" flex="1 0 0" minWidth={0}>
                    <Cell.Addon>
                      <RichIcon.Root size="500" aria-hidden="true">
                        <RichIcon.MaskedContent>
                          <RichIcon.Graphic>
                            <PlusIcon />
                          </RichIcon.Graphic>
                        </RichIcon.MaskedContent>
                      </RichIcon.Root>
                    </Cell.Addon>
                    <Cell.Content>
                      <List.Root size="500">
                        <List.Item size="500">
                          <List.Item.TitleContent>
                            <List.Item.Title>
                              <Select.ItemText>{fruit.label}</Select.ItemText>
                            </List.Item.Title>
                          </List.Item.TitleContent>
                        </List.Item>
                        <List.Item size="400">
                          <List.Item.TitleContent>
                            <List.Item.Title>Fruit</List.Item.Title>
                          </List.Item.TitleContent>
                        </List.Item>
                      </List.Root>
                    </Cell.Content>
                    <Cell.Addon>
                      <Select.ItemIndicator>
                        <CheckIcon size={16} aria-hidden="true" />
                      </Select.ItemIndicator>
                    </Cell.Addon>
                  </Cell.Root>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  ),
};
