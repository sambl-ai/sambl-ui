import { Box, Button, Flex, HStack, NavBar, Popup, Typography, VStack } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Responsive Composition',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const RecipeVariants: Story = {
  render: () => (
    <VStack gap="300">
      <Typography as="p" preset="compact.300.accent">
        Resize the viewport to compare responsive and fixed variants.
      </Typography>
      <Button.Root
        data-testid="responsive-recipe"
        size={{ base: '300', md: '500', xl: '700' }}
        variant={{ base: 'secondary', md: 'primary', xl: 'tertiary' }}
        intent="brand"
      >
        <Button.Label>Responsive button</Button.Label>
      </Button.Root>
      <Button.Root
        data-testid="grouped-recipe"
        size="300"
        variant="secondary"
        intent="brand"
        md={{ size: '500', variant: 'primary', marginTop: 33 }}
        xl={{ size: '700', variant: 'tertiary' }}
      >
        <Button.Label>Grouped media button</Button.Label>
      </Button.Root>
      <Button.Root
        data-testid="max-recipe"
        size={{ base: '300', maxMd: '500' }}
        variant="secondary"
      >
        <Button.Label>Maximum width variant</Button.Label>
      </Button.Root>
      <HStack gap="300" alignItems="center">
        <Button.Root data-testid="reference-small" size="300" variant="secondary" intent="brand">
          <Button.Label>Small</Button.Label>
        </Button.Root>
        <Button.Root data-testid="reference-medium" size="500" variant="primary" intent="brand">
          <Button.Label>Medium</Button.Label>
        </Button.Root>
        <Button.Root data-testid="reference-large" size="700" variant="tertiary" intent="brand">
          <Button.Label>Large</Button.Label>
        </Button.Root>
      </HStack>
    </VStack>
  ),
};

export const Composition: Story = {
  render: () => (
    <VStack gap="300">
      <Box as="section" data-testid="box" md={{ padding: '500', margin: 33 }}>
        <Flex data-testid="flex" display={{ md: 'grid' }}>
          <Typography as="p" preset="semantic.header-xs.accent">
            Composable primitives
          </Typography>
        </Flex>
      </Box>
      <Popup.Root>
        <Popup.Trigger asChild>
          <Button.Root>
            <Button.Label>Open composed popup</Button.Label>
          </Button.Root>
        </Popup.Trigger>
        <Popup.Portal>
          <Popup.Backdrop />
          <Popup.Positioner>
            <Popup.Content>
              <Popup.Header>
                <NavBar.Root>
                  <NavBar.Start>
                    <Typography preset="compact.200.default">Start content</Typography>
                  </NavBar.Start>
                  <NavBar.Center>
                    <Popup.Title as="h2" preset="semantic.header-xs.accent">
                      Preset title
                    </Popup.Title>
                  </NavBar.Center>
                  <NavBar.End>
                    <Popup.CloseTrigger asChild>
                      <Button.Root aria-label="Close popup">
                        <Button.Label>Close</Button.Label>
                      </Button.Root>
                    </Popup.CloseTrigger>
                  </NavBar.End>
                </NavBar.Root>
              </Popup.Header>
              <Popup.Body>
                <Popup.Description preset="compact.300.accent">
                  Custom description typography
                </Popup.Description>
                <Typography preset="semantic.header-xs.accent" data-testid="preset-reference">
                  Reference title
                </Typography>
                <Typography
                  preset="semantic.header-xs.accent"
                  fontSize="37px"
                  data-testid="preset-override"
                >
                  Explicit override
                </Typography>
              </Popup.Body>
            </Popup.Content>
          </Popup.Positioner>
        </Popup.Portal>
      </Popup.Root>
    </VStack>
  ),
};
