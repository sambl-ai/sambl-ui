import { PlusIcon } from '@sambl/icons';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Chips,
  FlexButton,
  Input,
  Loader,
  Pimple,
  Radio,
  RichIcon,
  SegmentedControl,
  Switch,
} from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Figma/Reference components',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Сопоставимые варианты исходного Sambl UI Kit: те же размеры, подписи и состояния. Значения внешнего вида приходят из контракта, а не из CSS историй.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const References: Story = {
  render: () => (
    <div className="story-stack">
      <div data-testid="figma-button-700">
        <Button.Root size="700" variant="primary" intent="brand">
          <Button.Label>Label</Button.Label>
        </Button.Root>
      </div>
      <Box data-testid="figma-input-600" width={320}>
        <Input.Root size="600" aria-label="Figma input" placeholder="Placeholder" />
      </Box>
      <div className="story-row">
        <div data-testid="figma-checkbox-600">
          <Checkbox.Root aria-label="Figma checkbox" size="600" defaultChecked>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Root>
        </div>
        <Radio.Root size="600" defaultValue="selected" aria-label="Figma radio">
          <Radio.Item aria-label="Selected option" value="selected" data-testid="figma-radio-600">
            <Radio.ItemControl>
              <Radio.Indicator />
            </Radio.ItemControl>
          </Radio.Item>
        </Radio.Root>
        <div data-testid="figma-switch-600">
          <Switch.Root size="600" defaultChecked>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.HiddenInput aria-label="Figma switch" />
          </Switch.Root>
        </div>
      </div>
    </div>
  ),
};

export const ButtonSizes: Story = {
  render: () => (
    <div className="story-row">
      {(['700', '600', '500', '400', '300', '200', '150', '100'] as const).map((size) => (
        <Button.Root key={size} size={size} variant="primary" intent="brand">
          <Button.Label>Label</Button.Label>
        </Button.Root>
      ))}
    </div>
  ),
};

export const ButtonVariants: Story = {
  render: () => (
    <div className="story-stack">
      {(['primary', 'secondary', 'tertiary'] as const).map((variant) => (
        <div className="story-row" key={variant}>
          {(['brand', 'neutral', 'positive', 'negative'] as const).map((intent) => (
            <Button.Root key={intent} size="700" variant={variant} intent={intent}>
              <Button.Label>Label</Button.Label>
            </Button.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const InputSizes: Story = {
  render: () => (
    <Box className="story-stack" width={320}>
      {(['600', '500', '400'] as const).map((size) => (
        <Input.Root key={size} size={size} aria-label={`Input ${size}`} placeholder="Placeholder" />
      ))}
    </Box>
  ),
};

export const ContentReferences: Story = {
  render: () => (
    <div className="story-stack">
      <div className="story-row">
        <Badge.Root size="600" variant="primary" intent="neutral" data-testid="figma-badge-600">
          <Badge.Content>
            <Badge.Label>Label</Badge.Label>
          </Badge.Content>
        </Badge.Root>
        <Pimple.Root size="700" tone="negroni" data-testid="figma-pimple-700">
          <Pimple.Label>2</Pimple.Label>
        </Pimple.Root>
        <Loader.Root
          variant="tone"
          tone="brand"
          role="status"
          aria-label="Loading"
          data-testid="figma-loader"
        >
          <Loader.Track />
          <Loader.Indicator />
        </Loader.Root>
        <RichIcon.Root size="900" data-testid="figma-rich-icon-900">
          <RichIcon.Graphic>
            <PlusIcon />
          </RichIcon.Graphic>
        </RichIcon.Root>
      </div>
      <div className="story-row">
        <FlexButton.Root size="600" intent="brand" data-testid="figma-flex-button-600">
          <FlexButton.Content>Label</FlexButton.Content>
        </FlexButton.Root>
        <Chips.Root size="700" intent="brand" aria-label="Filters" defaultValue={['filter']}>
          <Chips.Item value="filter" data-testid="figma-chip-700">
            <Chips.Item.Label>Label</Chips.Item.Label>
          </Chips.Item>
        </Chips.Root>
      </div>
      <SegmentedControl.Root
        size="700"
        defaultValue="first"
        aria-label="Figma segmented control"
        width={416}
      >
        <SegmentedControl.Item value="first" data-testid="figma-segment-700">
          <SegmentedControl.Item.Control />
          <SegmentedControl.Item.Label>Label</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
        <SegmentedControl.Item value="second">
          <SegmentedControl.Item.Control />
          <SegmentedControl.Item.Label>Label</SegmentedControl.Item.Label>
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    </div>
  ),
};

export const NestedThemes: Story = {
  render: () => (
    <div data-theme="dark" className="story-stack">
      <Button.Root intent="neutral" variant="primary">
        Dark parent
      </Button.Root>
      <div data-theme="light">
        <Button.Root intent="neutral" variant="primary">
          Light child
        </Button.Root>
      </div>
    </div>
  ),
};
