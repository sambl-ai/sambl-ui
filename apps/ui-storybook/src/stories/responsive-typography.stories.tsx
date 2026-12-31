import { Button, Popup, Typography, VStack } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Responsive Typography',
  parameters: {
    docs: {
      description: {
        component:
          'A generated typography preset can change by breakpoint on Typography and any styled text part. Explicit style props override preset properties at the same condition. Resize the canvas to compare base and md.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const presets = {
  base: 'compact.300.default',
  md: 'semantic.header-xs.accent',
} as const;

export const TextAndParts: Story = {
  render: () => (
    <VStack gap="300">
      <Typography as="h2" preset={presets} data-testid="responsive-typography">
        Responsive heading preset
      </Typography>
      <Button.Root>
        <Button.Label
          preset="compact.300.default"
          md={{ preset: 'semantic.header-xs.accent', fontSize: '32px' }}
        >
          Responsive button label
        </Button.Label>
      </Button.Root>
      <Popup.Root>
        <Popup.Trigger asChild>
          <Button.Root>
            <Button.Label>Open popup</Button.Label>
          </Button.Root>
        </Popup.Trigger>
        <Popup.Portal>
          <Popup.Backdrop />
          <Popup.Positioner>
            <Popup.Content>
              <Popup.Title preset={presets}>Responsive popup title</Popup.Title>
              <Popup.CloseTrigger asChild>
                <Button.Root aria-label="Close popup">
                  <Button.Label>Close</Button.Label>
                </Button.Root>
              </Popup.CloseTrigger>
            </Popup.Content>
          </Popup.Positioner>
        </Popup.Portal>
      </Popup.Root>
    </VStack>
  ),
};
