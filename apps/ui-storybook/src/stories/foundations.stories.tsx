import {
  Badge,
  Button,
  Chips,
  Input,
  Link,
  Loader,
  SegmentedControl,
  SemanticText,
  Separator,
  Skeleton,
  Textarea,
} from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

const meta = {
  title: 'Components/Foundation',
  parameters: {
    docs: {
      description: {
        component:
          'Compound-компоненты используют рецепт из SamblProvider. Варианты и их типы генерируются из контракта; набор ниже показывает реальные публичные части.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Catalog: Story = {
  render: () => (
    <div className="story-stack">
      <SemanticText variant="paragraph-m">Semantic text</SemanticText>
      <div className="story-row">
        <Button.Root size="700" variant="primary" intent="brand">
          <Button.Label>Continue</Button.Label>
        </Button.Root>
        <Button.Root
          size="700"
          variant="primary"
          intent="brand"
          loading
          loadingIndicator={
            <Loader.Root variant="on-tone" tone="brand" aria-hidden="true">
              <Loader.Track>
                <Loader.Indicator />
              </Loader.Track>
            </Loader.Root>
          }
        >
          <Button.Label>Loading</Button.Label>
        </Button.Root>
        <Badge.Root size="400" variant="primary" intent="positive">
          <Badge.Content>
            <Badge.Label>New</Badge.Label>
          </Badge.Content>
        </Badge.Root>
      </div>
      <Input.Root size="600" aria-label="Username" placeholder="Username" />

      <Separator />
      <div className="story-row">
        <Skeleton.Root aria-hidden="true">
          <Skeleton.Surface />
        </Skeleton.Root>
      </div>
    </div>
  ),
};

export const ButtonStates: Story = {
  render: () => (
    <div className="story-row">
      <Button.Root size="600" variant="primary" intent="brand">
        <Button.Label>Default</Button.Label>
      </Button.Root>
      <Button.Root size="600" variant="primary" intent="brand" disabled>
        <Button.Label>Disabled</Button.Label>
      </Button.Root>
      <Button.Root
        size="600"
        variant="primary"
        intent="brand"
        loading
        loadingIndicator={
          <Loader.Root variant="on-tone" tone="brand" aria-hidden="true">
            <Loader.Track>
              <Loader.Indicator />
            </Loader.Track>
          </Loader.Root>
        }
      >
        <Button.Label>Loading</Button.Label>
      </Button.Root>
    </div>
  ),
};

export const MoreFamilies: Story = {
  render: () => {
    const [view, setView] = useState('list');
    return (
      <div className="story-stack">
        <div className="story-row">
          <Chips.Root size="500" intent="brand" aria-label="Filters">
            <Chips.Item value="filter">
              <Chips.Item.Label>Filter</Chips.Item.Label>
            </Chips.Item>
          </Chips.Root>
          <Link href="#documentation">Documentation</Link>
        </div>
        <Textarea.Root size="600" aria-label="Notes" placeholder="Notes" />

        <SegmentedControl.Root
          size="600"
          value={view}
          onValueChange={(details) => setView(details.value ?? 'list')}
        >
          <SegmentedControl.Indicator />
          <SegmentedControl.Item value="list" size="600">
            <SegmentedControl.Item.Control />
            <SegmentedControl.Item.Label>List</SegmentedControl.Item.Label>
          </SegmentedControl.Item>
          <SegmentedControl.Item value="grid" size="600">
            <SegmentedControl.Item.Control />
            <SegmentedControl.Item.Label>Grid</SegmentedControl.Item.Label>
          </SegmentedControl.Item>
        </SegmentedControl.Root>
        <output>View: {view}</output>
      </div>
    );
  },
};
