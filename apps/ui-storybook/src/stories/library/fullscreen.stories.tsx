import { Button, Fullscreen, NavBar } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import close from './assets/close.svg';

const meta = {
  title: 'Compositions/Fullscreen',
  parameters: {
    docs: {
      description: {
        component: 'Full-screen Ark Dialog with a composable header, scrollable body, and footer.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Example() {
  return (
    <Fullscreen.Root defaultOpen>
      <Fullscreen.Trigger asChild>
        <Button.Root size="700" variant="primary" intent="brand" type="button">
          <Button.Label>Open fullscreen</Button.Label>
        </Button.Root>
      </Fullscreen.Trigger>
      <Fullscreen.Portal>
        <Fullscreen.Positioner>
          <Fullscreen.Content>
            <Fullscreen.Header>
              <NavBar.Root aria-label="Fullscreen navigation">
                <NavBar.Start>
                  <Fullscreen.Title>Title</Fullscreen.Title>
                </NavBar.Start>
                <NavBar.End>
                  <Fullscreen.CloseTrigger aria-label="Close fullscreen">
                    <img src={close} alt="" width={16} height={16} />
                  </Fullscreen.CloseTrigger>
                </NavBar.End>
              </NavBar.Root>
            </Fullscreen.Header>
            <Fullscreen.Body />
            <Fullscreen.Footer>
              <Button.Root size="700" variant="secondary" intent="neutral" type="button">
                <Button.Label>Cancel</Button.Label>
              </Button.Root>
              <Button.Root size="700" variant="primary" intent="brand" type="button">
                <Button.Label>Confirm</Button.Label>
              </Button.Root>
            </Fullscreen.Footer>
          </Fullscreen.Content>
        </Fullscreen.Positioner>
      </Fullscreen.Portal>
    </Fullscreen.Root>
  );
}

export const Playground: Story = { render: Example };
