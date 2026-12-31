import { CheckIcon, ChevronDownIcon, CloseIcon, PlusIcon } from '@sambl/icons';
import {
  Button,
  createListCollection,
  createToaster,
  FlexButton,
  Markdown,
  NotificationProvider,
  RichIcon,
  Select,
  Snackbar,
  Toast,
} from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const toastStore = createToaster({ placement: 'bottom-end' });
const snackbarStore = createToaster({ placement: 'bottom-start' });
const choices = createListCollection({
  items: [
    { label: 'Standard', value: 'standard' },
    { label: 'Custom', value: 'custom' },
  ],
});

const meta = { title: 'Components/Content and notifications' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const MarkdownAndCustomSelect: Story = {
  render: () => (
    <div className="story-stack">
      <Markdown.Root>
        <Markdown.Heading2>Markdown recipe</Markdown.Heading2>
        <Markdown.Paragraph>
          Structured content uses semantic HTML, with styles from the generated markdown recipe.
        </Markdown.Paragraph>
      </Markdown.Root>
      <Select.Root collection={choices}>
        <Select.Label>Delivery</Select.Label>
        <Select.Control>
          <Select.Trigger>
            <Select.ValueText placeholder="Choose delivery" />
            <Select.Indicator>
              <ChevronDownIcon size={16} aria-hidden="true" />
            </Select.Indicator>
          </Select.Trigger>
        </Select.Control>
        <Select.HiddenSelect />
        <Select.Portal>
          <Select.Positioner>
            <Select.Content>
              {choices.items.map((item) => (
                <Select.CustomItem key={item.value} item={item}>
                  <Select.CustomItemText>{item.label}</Select.CustomItemText>
                  <Select.CustomItemIndicator>
                    <CheckIcon size={16} aria-hidden="true" />
                  </Select.CustomItemIndicator>
                </Select.CustomItem>
              ))}
            </Select.Content>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  ),
};

export const ToastAndSnackbar: Story = {
  render: () => (
    <div className="story-stack">
      <div className="story-row">
        <Button.Root
          size="500"
          variant="primary"
          intent="brand"
          type="button"
          onClick={() => toastStore.create({ title: 'Changes saved' })}
        >
          <Button.Label>Show toast</Button.Label>
        </Button.Root>
        <Button.Root
          size="500"
          variant="secondary"
          intent="neutral"
          type="button"
          onClick={() =>
            snackbarStore.create({
              title: 'Connection restored',
              description: 'Changes can sync again.',
            })
          }
        >
          <Button.Label>Show snackbar</Button.Label>
        </Button.Root>
      </div>
      <NotificationProvider toaster={toastStore}>
        {(item) => (
          <Toast.Root>
            <Toast.Icon>
              <RichIcon.Root size="400" aria-hidden="true">
                <RichIcon.MaskedContent>
                  <RichIcon.Graphic>
                    <PlusIcon />
                  </RichIcon.Graphic>
                </RichIcon.MaskedContent>
              </RichIcon.Root>
            </Toast.Icon>
            <Toast.Label>{item.title}</Toast.Label>
          </Toast.Root>
        )}
      </NotificationProvider>
      <NotificationProvider toaster={snackbarStore}>
        {(item) => (
          <Snackbar.Root intent="neutral">
            <Snackbar.Content>
              <RichIcon.Root size="600" flexShrink={0} aria-hidden="true">
                <RichIcon.MaskedContent>
                  <RichIcon.Graphic>
                    <PlusIcon />
                  </RichIcon.Graphic>
                </RichIcon.MaskedContent>
              </RichIcon.Root>
              <Snackbar.MessageGroup>
                <Snackbar.TextList>
                  <Snackbar.Message>{item.title}</Snackbar.Message>
                  <Snackbar.Description>{item.description}</Snackbar.Description>
                </Snackbar.TextList>
                <Snackbar.Actions>
                  <FlexButton.Root
                    size="400"
                    intent="neutral"
                    onClick={() => snackbarStore.dismiss(item.id)}
                  >
                    Dismiss
                  </FlexButton.Root>
                </Snackbar.Actions>
              </Snackbar.MessageGroup>
            </Snackbar.Content>
            <Snackbar.CloseTrigger asChild>
              <Button.Root
                size="200"
                variant="secondary"
                intent="neutral"
                aria-label="Close snackbar"
              >
                <Button.Icon>
                  <CloseIcon size={14} aria-hidden="true" />
                </Button.Icon>
              </Button.Root>
            </Snackbar.CloseTrigger>
          </Snackbar.Root>
        )}
      </NotificationProvider>
    </div>
  ),
};
