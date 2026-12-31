import type { ReactElement } from 'react';
import {
  Accordion,
  Badge,
  Board,
  Box,
  Breadcrumbs,
  Button,
  Cell,
  CharacterCount,
  Checkbox,
  Chips,
  createListCollection,
  Dropdown,
  Field,
  Flex,
  FlexButton,
  Fullscreen,
  HStack,
  Icon,
  Image,
  InlineInput,
  Input,
  Link,
  List,
  Loader,
  Markdown,
  Modal,
  NavBar,
  Pimple,
  Popup,
  Progress,
  Radio,
  RichIcon,
  SegmentedControl,
  Select,
  SemanticText,
  Separator,
  Shape,
  Skeleton,
  Slider,
  Switch,
  TabBar,
  Tabs,
  Tappable,
  Textarea,
  Tooltip,
  Typography,
  VStack,
} from '..';

export const probe = {
  preset: 'text.250.default',
  boxSize: 37,
  minBoxSize: 23,
  maxBoxSize: 59,
} as const;
const collection = createListCollection({ items: ['day'] });

function recipient(selector: string, element: ReactElement) {
  return { selector, element };
}

export const recipients = {
  'Accordion.Root': recipient('div[data-scope="accordion"]', <Accordion.Root {...probe} />),
  'Badge.Root': recipient('span.badge__root', <Badge.Root {...probe} />),
  'Board.Root': recipient('div.board__root', <Board.Root {...probe} />),
  Box: recipient('section', <Box as="section" {...probe} />),
  'Breadcrumbs.Root': recipient('nav', <Breadcrumbs.Root {...probe} />),
  'Button.Root': recipient(
    'button.button__root',
    <Button.Root {...probe}>
      <Button.Label>Save</Button.Label>
    </Button.Root>,
  ),
  'Button.Root asChild': recipient(
    'a.button__root',
    <Button.Root asChild {...probe}>
      <a href="#save">Save</a>
    </Button.Root>,
  ),
  'Button.Label': recipient(
    'span[data-sambl-button-label]',
    <Button.Root>
      <Button.Label {...probe}>Save</Button.Label>
    </Button.Root>,
  ),
  'Button.Icon': recipient(
    'svg.button__icon',
    <Button.Root>
      <Button.Icon {...probe}>
        <Icon />
      </Button.Icon>
    </Button.Root>,
  ),
  'Cell.Root': recipient('div.shared-cell__root', <Cell.Root {...probe} />),
  CharacterCount: recipient('output', <CharacterCount count={2} total={10} {...probe} />),
  'Checkbox.Root': recipient(
    'label[data-part="root"]',
    <Checkbox.Root {...probe}>
      <Checkbox.Control />
    </Checkbox.Root>,
  ),
  'Chips.Root': recipient(
    'div[data-part="root"]',
    <Chips.Root {...probe}>
      <Chips.Item value="day">Day</Chips.Item>
    </Chips.Root>,
  ),
  'Chips.Item.Label': recipient(
    'span.chip__label',
    <Chips.Root>
      <Chips.Item value="day">
        <Chips.Item.Label {...probe}>Day</Chips.Item.Label>
      </Chips.Item>
    </Chips.Root>,
  ),
  'Dropdown.Trigger': recipient(
    'button[data-part="trigger"]',
    <Dropdown.Root>
      <Dropdown.Trigger {...probe}>Menu</Dropdown.Trigger>
    </Dropdown.Root>,
  ),
  'Field.Root': recipient(
    'div[data-part="root"]',
    <Field.Root {...probe}>
      <Field.Label>Title</Field.Label>
    </Field.Root>,
  ),
  Flex: recipient('div', <Flex {...probe} />),
  'FlexButton.Root': recipient('button', <FlexButton.Root {...probe}>Save</FlexButton.Root>),
  'FlexButton.Content': recipient(
    'span.flex-button__content',
    <FlexButton.Root>
      <FlexButton.Content {...probe}>Save</FlexButton.Content>
    </FlexButton.Root>,
  ),
  'Fullscreen.Trigger': recipient(
    'button[data-part="trigger"]',
    <Fullscreen.Root>
      <Fullscreen.Trigger {...probe}>Open</Fullscreen.Trigger>
    </Fullscreen.Root>,
  ),
  HStack: recipient('div', <HStack {...probe} />),
  Icon: recipient('svg', <Icon {...probe} />),
  'Image.Root': recipient(
    'span',
    <Image.Root {...probe}>
      <Image.Img alt="Image" />
    </Image.Root>,
  ),
  'Image.Img': recipient(
    'img',
    <Image.Root>
      <Image.Img alt="Image" {...probe} />
    </Image.Root>,
  ),
  'InlineInput.Root': recipient('textarea', <InlineInput.Root {...probe} />),
  'Input.Root': recipient('input', <Input.Root {...probe} />),
  Link: recipient(
    'a',
    <Link href="#home" {...probe}>
      Home
    </Link>,
  ),
  'List.Root': recipient('ul', <List.Root {...probe} />),
  'List.Item.Title': recipient(
    'span.list-item__title',
    <List.Root>
      <List.Item>
        <List.Item.TitleContent>
          <List.Item.Title {...probe}>Day</List.Item.Title>
        </List.Item.TitleContent>
      </List.Item>
    </List.Root>,
  ),
  'Loader.Root': recipient('span.loader__root', <Loader.Root {...probe} />),
  'Markdown.Paragraph': recipient(
    'p',
    <Markdown.Root>
      <Markdown.Paragraph {...probe}>Text</Markdown.Paragraph>
    </Markdown.Root>,
  ),
  'Modal.Trigger': recipient(
    'button[data-part="trigger"]',
    <Modal.Root>
      <Modal.Trigger {...probe}>Open</Modal.Trigger>
    </Modal.Root>,
  ),
  'NavBar.Root': recipient('nav', <NavBar.Root {...probe} />),
  'Pimple.Root': recipient('span', <Pimple.Root {...probe} />),
  'Popup.Trigger': recipient(
    'button[data-part="trigger"]',
    <Popup.Root>
      <Popup.Trigger {...probe}>Open</Popup.Trigger>
    </Popup.Root>,
  ),
  'Progress.Root': recipient('div[data-part="root"]', <Progress.Root {...probe} />),
  'Radio.Root': recipient(
    'div[data-part="root"]',
    <Radio.Root {...probe}>
      <Radio.Item value="x">X</Radio.Item>
    </Radio.Root>,
  ),
  'Radio.Indicator': recipient(
    'svg.radio__icon',
    <Radio.Root value="x">
      <Radio.Item value="x">
        <Radio.ItemControl>
          <Radio.Indicator {...probe} />
        </Radio.ItemControl>
      </Radio.Item>
    </Radio.Root>,
  ),
  'RichIcon.Root': recipient('span.rich-icon__root', <RichIcon.Root {...probe} />),
  'RichIcon.MaskedContent': recipient(
    'span.rich-icon__masked-content',
    <RichIcon.Root>
      <RichIcon.MaskedContent {...probe} />
    </RichIcon.Root>,
  ),
  'RichIcon.Graphic': recipient(
    'svg.rich-icon__icon',
    <RichIcon.Root>
      <RichIcon.MaskedContent>
        <RichIcon.Graphic {...probe}>
          <Icon />
        </RichIcon.Graphic>
      </RichIcon.MaskedContent>
    </RichIcon.Root>,
  ),
  'RichIcon.Slot': recipient(
    'span.rich-icon__slot',
    <RichIcon.Root>
      <RichIcon.MaskedContent>
        <RichIcon.Slot {...probe}>A</RichIcon.Slot>
      </RichIcon.MaskedContent>
    </RichIcon.Root>,
  ),
  'RichIcon.Image': recipient(
    'img',
    <RichIcon.Root>
      <RichIcon.MaskedContent>
        <RichIcon.Image alt="Logo" {...probe} />
      </RichIcon.MaskedContent>
    </RichIcon.Root>,
  ),
  'RichIcon.Stroke': recipient(
    'svg[data-sambl-rich-icon-stroke]',
    <RichIcon.Root>
      <RichIcon.Stroke {...probe} />
    </RichIcon.Root>,
  ),
  'SegmentedControl.Root': recipient(
    'div[data-part="root"]',
    <SegmentedControl.Root {...probe}>
      <SegmentedControl.Item value="x">X</SegmentedControl.Item>
    </SegmentedControl.Root>,
  ),
  'Select.Root': recipient(
    'div[data-part="root"]',
    <Select.Root collection={collection} {...probe}>
      <Select.Control>
        <Select.Trigger>Choose</Select.Trigger>
      </Select.Control>
    </Select.Root>,
  ),
  'Select.Trigger': recipient(
    'button[data-part="trigger"]',
    <Select.Root collection={collection}>
      <Select.Control>
        <Select.Trigger {...probe}>Choose</Select.Trigger>
      </Select.Control>
    </Select.Root>,
  ),
  'Select.ItemText': recipient(
    'span[data-part="item-text"]',
    <Select.Root collection={collection} open>
      <Select.Control>
        <Select.Trigger>Choose</Select.Trigger>
      </Select.Control>
      <Select.Portal>
        <Select.Positioner>
          <Select.Content>
            <Select.Item item="day">
              <Select.ItemText {...probe}>Day</Select.ItemText>
            </Select.Item>
          </Select.Content>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>,
  ),
  SemanticText: recipient('div.semantic-text__root', <SemanticText {...probe} />),
  Separator: recipient('hr', <Separator {...probe} />),
  'Shape.Root': recipient('span[data-sambl-root="shape"]', <Shape.Root {...probe} />),
  'Skeleton.Root': recipient('span.skeleton__root', <Skeleton.Root {...probe} />),
  'Slider.Root': recipient(
    'div[data-part="root"]',
    <Slider.Root {...probe}>
      <Slider.Control>
        <Slider.Track />
      </Slider.Control>
    </Slider.Root>,
  ),
  'Switch.Root': recipient(
    'label[data-part="root"]',
    <Switch.Root {...probe}>
      <Switch.Control />
    </Switch.Root>,
  ),
  'TabBar.Root': recipient('nav', <TabBar.Root {...probe} />),
  'Tabs.Root': recipient(
    'div[data-part="root"]',
    <Tabs.Root {...probe}>
      <Tabs.List>
        <Tabs.Trigger value="x">X</Tabs.Trigger>
      </Tabs.List>
    </Tabs.Root>,
  ),
  Tappable: recipient('button', <Tappable {...probe}>Open</Tappable>),
  'Textarea.Root': recipient('textarea', <Textarea.Root {...probe} />),
  'Tooltip.Trigger': recipient(
    'button[data-part="trigger"]',
    <Tooltip.Root>
      <Tooltip.Trigger {...probe}>Info</Tooltip.Trigger>
    </Tooltip.Root>,
  ),
  'Tooltip.Text': recipient(
    'span.tooltip-content__content',
    <Tooltip.Root open>
      <Tooltip.Trigger>Info</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Content>
            <Tooltip.Panel>
              <Tooltip.Text {...probe}>Details</Tooltip.Text>
            </Tooltip.Panel>
          </Tooltip.Content>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>,
  ),
  Typography: recipient('span', <Typography {...probe}>Text</Typography>),
  VStack: recipient('div', <VStack {...probe} />),
};
