import { CheckIcon, PlusIcon } from '@sambl/icons';
import { Button, Cell, createListCollection, List, RichIcon, Select } from '@sambl/ui';

const choices = createListCollection({
  items: [
    { label: 'Option one', value: 'one' },
    { label: 'Option two', value: 'two' },
    { label: 'Option three', value: 'three' },
  ],
});

function itemContent(value: string) {
  return (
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
                <Select.ItemText>{value}</Select.ItemText>
              </List.Item.Title>
            </List.Item.TitleContent>
          </List.Item>
          <List.Item size="400">
            <List.Item.TitleContent>
              <List.Item.Title>Supporting text</List.Item.Title>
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
  );
}

export function selectPreview(layout: 'standard' | 'custom' | 'detailed' = 'standard') {
  return (
    <Select.Root collection={choices} defaultValue={['one']} name="option">
      <Select.Label>Choose an option</Select.Label>
      <Select.Control>
        <Select.Trigger asChild>
          <Button.Root variant="secondary" intent="neutral">
            <Button.Label>
              <Select.ValueText placeholder="Select an option" />
            </Button.Label>
          </Button.Root>
        </Select.Trigger>
      </Select.Control>
      <Select.HiddenSelect />
      <Select.Portal>
        <Select.Positioner>
          <Select.Content>
            {choices.items.map((choice) =>
              layout === 'custom' ? (
                <Select.CustomItem key={choice.value} item={choice}>
                  <PlusIcon size={16} aria-hidden="true" />
                  <Select.CustomItemText>{choice.label}</Select.CustomItemText>
                  <Select.CustomItemIndicator>
                    <CheckIcon size={16} aria-hidden="true" />
                  </Select.CustomItemIndicator>
                </Select.CustomItem>
              ) : layout === 'detailed' ? (
                <Select.Item key={choice.value} item={choice}>
                  {itemContent(choice.label)}
                </Select.Item>
              ) : (
                <Select.Item key={choice.value} item={choice}>
                  <Cell.Root size="md" flex="1 0 0" minWidth={0}>
                    <Cell.Content>
                      <Select.ItemText>{choice.label}</Select.ItemText>
                    </Cell.Content>
                    <Cell.Addon>
                      <Select.ItemIndicator>
                        <CheckIcon size={16} aria-hidden="true" />
                      </Select.ItemIndicator>
                    </Cell.Addon>
                  </Cell.Root>
                </Select.Item>
              ),
            )}
          </Select.Content>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
