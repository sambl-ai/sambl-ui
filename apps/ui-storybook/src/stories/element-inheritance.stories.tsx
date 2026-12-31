import { Board, createSamblElement, Tappable, Typography, VStack } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const Card = createSamblElement(Board.Root, {
  padding: '16px',
  borderRadius: '12px',
  alignItems: 'stretch',
});
const SpaciousCard = createSamblElement(Card, { padding: '24px', md: { padding: '32px' } });
const Action = createSamblElement(Tappable, {
  padding: '12px',
  borderRadius: '8px',
  backgroundColor: 'colors.background.neutral-low',
});
const AccentAction = createSamblElement(Action, { padding: '16px', borderRadius: '12px' });

const meta = {
  title: 'Foundations/Element Inheritance',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Extend a component with createSamblElement(Board.Root, styles) or createSamblElement(Tappable, styles). Its behavior, recipe and native props remain available. Base defaults are followed by derived defaults and explicit JSX props. Extending an existing factory element combines styles into one override class. Responsive defaults can be overridden per condition. A scalar value replaces the entire inherited value.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const BoardStyles: Story = {
  render: () => (
    <VStack gap="300" alignItems="start">
      <Typography as="h2" preset="compact.400.accent">
        Extending Board
      </Typography>
      <Board.Root data-testid="original-board">
        <Board.Items>Original Board surface</Board.Items>
      </Board.Root>
      <Card as="section" aria-label="Card" data-testid="derived-board">
        <Board.Items>Inherited surface, 16 px padding, 12 px radius</Board.Items>
      </Card>
      <SpaciousCard
        as="section"
        aria-label="Spacious card"
        padding={{ md: '40px' }}
        data-testid="extended-board"
      >
        <Board.Items>24 px padding, explicitly overridden to 40 px at md</Board.Items>
      </SpaciousCard>
      <SpaciousCard padding="20px" data-testid="scalar-board">
        <Board.Items>A scalar prop replaces all inherited responsive padding</Board.Items>
      </SpaciousCard>
    </VStack>
  ),
};

function TappableExample() {
  const [count, setCount] = useState(0);
  return (
    <VStack gap="300" alignItems="start">
      <Typography as="h2" preset="compact.400.accent">
        Extending Tappable
      </Typography>
      <AccentAction data-testid="derived-action" onClick={() => setCount((value) => value + 1)}>
        Keyboard action
      </AccentAction>
      <AccentAction disabled onClick={() => setCount((value) => value + 1)}>
        Disabled action
      </AccentAction>
      <AccentAction
        as="a"
        href="/destination"
        disabled
        onClick={() => setCount((value) => value + 1)}
      >
        Disabled link
      </AccentAction>
      <AccentAction asChild padding="20px" onClick={() => setCount((value) => value + 1)}>
        <button type="button">Slotted action</button>
      </AccentAction>
      <output aria-live="polite">Activated {count} times</output>
    </VStack>
  );
}

export const TappableBehavior: Story = { render: () => <TappableExample /> };
