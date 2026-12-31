// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithDesign } from '../../system/__tests__/test-design-provider';
import {
  Accordion,
  Badge,
  Checkbox,
  Chips,
  FlexButton,
  Icon,
  type IconProps,
  Input,
  Radio,
  RichIcon,
  SegmentedControl,
  TabBar,
  Tabs,
} from '..';

afterEach(cleanup);

function SampleIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 20 20" {...props}>
      <path d="M2 10h16" />
    </Icon>
  );
}

const glyph = (
  <Icon viewBox="0 0 20 20" className="caller">
    <path d="M2 10h16" />
  </Icon>
);

const iconProps = (mode: string) => (mode === 'child' ? { children: glyph } : { as: SampleIcon });

it.each(['child', 'as'])('applies the icon slot directly to each SVG via %s', (mode) => {
  const props = { ...iconProps(mode), className: 'slot', marginInlineStart: 2 };
  const { container } = renderWithDesign(
    <>
      <Badge.Root>
        <Badge.Content>
          <Badge.Icon {...props} />
          New
        </Badge.Content>
      </Badge.Root>
      <FlexButton.Root>
        <FlexButton.Icon {...props} />
        Save
      </FlexButton.Root>
      <Chips.Root>
        <Chips.Item value="design">
          <Chips.Item.Icon {...props} />
          Design
        </Chips.Item>
      </Chips.Root>
      <SegmentedControl.Root defaultValue="day">
        <SegmentedControl.Item value="day">
          <SegmentedControl.Item.Control />
          <SegmentedControl.Item.Content>
            <SegmentedControl.Item.Icon {...props} />
            <SegmentedControl.Item.Label>Day</SegmentedControl.Item.Label>
          </SegmentedControl.Item.Content>
        </SegmentedControl.Item>
      </SegmentedControl.Root>
      <Tabs.Root defaultValue="files">
        <Tabs.List>
          <Tabs.Trigger value="files">
            <Tabs.TriggerIcon {...props} />
            Files
          </Tabs.Trigger>
        </Tabs.List>
      </Tabs.Root>
      <TabBar.Root>
        <TabBar.Item href="#home">
          <TabBar.ItemContent>
            <TabBar.ItemIcon {...props} />
            Home
          </TabBar.ItemContent>
        </TabBar.Item>
      </TabBar.Root>
      <RichIcon.Root>
        <RichIcon.MaskedContent>
          <RichIcon.Graphic {...props} />
        </RichIcon.MaskedContent>
      </RichIcon.Root>
      <Accordion.Root>
        <Accordion.Item value="details">
          <Accordion.ItemTrigger>
            Details
            <Accordion.ItemIndicator>
              <Accordion.IndicatorButton>
                <Accordion.IndicatorIcon {...props} />
              </Accordion.IndicatorButton>
            </Accordion.ItemIndicator>
          </Accordion.ItemTrigger>
          <Accordion.ItemContent>Details content</Accordion.ItemContent>
        </Accordion.Item>
      </Accordion.Root>
    </>,
  );
  const slots = [
    'badge__content',
    'flex-button__content',
    'chip__content',
    'segment__content',
    'tab__content',
    'tab-bar-item__content',
    'rich-icon__masked-content',
    'accordion-button__root',
  ];
  for (const parent of slots) {
    const recipe = parent.split('__')[0];
    expect
      .soft(container.querySelector(`.${parent} > svg.${recipe}__icon.slot`), parent)
      .toBeTruthy();
  }
  for (const svg of container.querySelectorAll('svg.slot')) {
    expect(svg.getAttribute('viewBox')).toBe('0 0 20 20');
    expect(svg.querySelector('path')).toBeTruthy();
    if (mode === 'child') expect(svg.classList.contains('caller')).toBe(true);
    expect(
      svg.matches('[as], [asChild], [marginInlineStart], [intrinsicWidth], [intrinsicHeight]'),
    ).toBe(false);
  }
});

it.each(['child', 'as'])('keeps both checkbox indicators under Ark control via %s', (mode) => {
  const source = iconProps(mode);
  const checkbox = (checked: boolean | 'indeterminate') => (
    <Checkbox.Root checked={checked} aria-label="Select all">
      <Checkbox.Control>
        <Checkbox.Indicator data-testid="check" {...source} />
        <Checkbox.Indicator indeterminate data-testid="mixed" {...source} />
      </Checkbox.Control>
    </Checkbox.Root>
  );
  const { rerender } = renderWithDesign(checkbox(false));
  for (const [state, expected] of [
    [false, 'unchecked'],
    [true, 'checked'],
    ['indeterminate', 'indeterminate'],
    [false, 'unchecked'],
  ] as const) {
    rerender(checkbox(state));
    const check = screen.getByTestId('check');
    const mixed = screen.getByTestId('mixed');
    expect(check.hasAttribute('hidden')).toBe(state !== true);
    expect(mixed.hasAttribute('hidden')).toBe(state !== 'indeterminate');
    for (const indicator of [check, mixed]) {
      expect(indicator.getAttribute('data-part')).toBe('indicator');
      expect(indicator.getAttribute('data-state')).toBe(expected);
      expect(indicator.hasAttribute('indeterminate')).toBe(false);
    }
  }
  for (const id of ['check', 'mixed']) {
    expect(screen.getByTestId(id).matches('.checkbox__root > svg.checkbox__icon')).toBe(true);
  }
});

it.each(['child', 'as'])('replaces the default radio dot with the selected SVG via %s', (mode) => {
  const source = iconProps(mode);
  const group = (value: string) => (
    <Radio.Root value={value}>
      <Radio.Item value="dot">
        <Radio.ItemControl>
          <Radio.Indicator />
        </Radio.ItemControl>
        Dot
      </Radio.Item>
      <Radio.Item value="custom">
        <Radio.ItemControl>
          <Radio.Indicator {...source} />
        </Radio.ItemControl>
        Custom
      </Radio.Item>
    </Radio.Root>
  );
  const { container, rerender } = renderWithDesign(group('dot'));
  const dot = container.querySelector('.radio__root > svg.radio__icon');
  if (!dot) throw new Error('Missing default radio dot');
  expect(dot.getAttribute('viewBox')).toBe('0 0 24 24');
  expect(dot.getAttribute('aria-hidden')).toBe('true');
  expect(dot.getAttribute('focusable')).toBe('false');
  expect(dot.querySelector(':scope > circle')?.getAttribute('fill')).toBe('currentColor');
  rerender(group('custom'));
  expect(dot.isConnected).toBe(false);
  expect(container.querySelectorAll('.radio__icon')).toHaveLength(1);
  const custom = container.querySelector('.radio__root > svg.radio__icon');
  if (!custom) throw new Error('Missing direct radio SVG');
  expect(custom.getAttribute('viewBox')).toBe('0 0 20 20');
  expect(custom.querySelector('circle, svg')).toBeNull();
  expect(custom.querySelector('path')?.getAttribute('d')).toBe('M2 10h16');
});

it('leaves text elements and arbitrary interactive input addons intact', () => {
  const onClick = vi.fn();
  renderWithDesign(
    <Input.Root aria-label="Amount">
      <Input.AddonStart>USD</Input.AddonStart>

      <Input.AddonEnd>
        <button type="button" onClick={onClick}>
          Convert
        </button>
      </Input.AddonEnd>
    </Input.Root>,
  );
  expect(screen.getByText('USD').matches('.input__root > span.input__addon')).toBe(true);
  const action = screen.getByRole('button', { name: 'Convert' });
  expect(action.closest('.input__addon[data-sambl-addon="end"]')).toBeTruthy();
  expect(action.closest('.input__icon')).toBeNull();
  fireEvent.click(action);
  expect(onClick).toHaveBeenCalledOnce();
});
