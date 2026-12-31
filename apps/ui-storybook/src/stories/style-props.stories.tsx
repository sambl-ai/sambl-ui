import { Box, Button, createSamblElement, Flex, HStack, Typography, VStack } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const Element = createSamblElement('section');
const meta = {
  title: 'Foundations/Style Props',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Style props accept generated token hints and raw CSS. Colors suggest only colors.* and palette.*; spacing suggests contract scales. Media conditions work on individual values or grouped props, and recipe axes such as Button size can be responsive. Box, Flex, VStack, and HStack support as and asChild.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const TokensAndRawCss: Story = {
  render: () => (
    <Element display="grid" gap="300" padding="300" data-testid="styled-element">
      <Typography preset="compact.300.accent">Token spacing and explicit CSS</Typography>
      <Button.Root marginBlockStart="300" width="240px" data-testid="token-button">
        <Button.Label paddingInline="20px">12px top margin</Button.Label>
      </Button.Root>
    </Element>
  ),
};

export const Responsive: Story = {
  render: () => (
    <Element
      padding={{ base: '4px', sm: '300', md: '500', xl: '20px' }}
      data-testid="responsive-element"
    >
      <Typography preset="compact.300.accent">
        Resize the viewport or change Platform in the toolbar
      </Typography>
      <Button.Root marginBlockStart={{ sm: '300', xl: '20px' }}>
        <Button.Label>Contract breakpoints</Button.Label>
      </Button.Root>
    </Element>
  ),
};

export const GroupedAndPolymorphic: Story = {
  render: () => (
    <Box
      as="section"
      padding={{ base: '20px', md: '300' }}
      md={{ color: 'colors.content.brand-primary' }}
    >
      <VStack gap="100">
        <HStack gap="100">
          <Typography preset="compact.300.accent">Grouped media and responsive recipe</Typography>
        </HStack>
        <Button.Root size={{ base: '400', md: '600' }}>Open</Button.Root>
        <Flex asChild gap="100">
          <a href="#style-props-example">A polymorphic link</a>
        </Flex>
      </VStack>
    </Box>
  ),
};
