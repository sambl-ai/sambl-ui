import { Checkbox, Chips, Radio, SegmentedControl, Switch, Tabs } from '@sambl/ui';
import type { RuntimeVariant } from './variant-grid';
import { interactionProps, variantValue } from './variant-grid';

type SelectSize = '400' | '500' | '600';
type SegmentSize = '400' | '500' | '600' | '700';
type TabSize = '300' | SegmentSize;

const selectionSize = (variant: RuntimeVariant): SelectSize =>
  (variant.Size ?? '600') as SelectSize;

export function CheckboxExample({ variant }: { variant: RuntimeVariant }) {
  const checked = variant['Is Checked'] === 'True';
  const disabled = variant.State === 'Disabled';
  return (
    <Checkbox.Root
      aria-label="Checkbox"
      size={selectionSize(variant)}
      defaultChecked={checked}
      disabled={disabled}
    >
      <Checkbox.Control {...interactionProps(variant)}>
        <Checkbox.Indicator />
      </Checkbox.Control>
    </Checkbox.Root>
  );
}

export function RadioExample({ variant }: { variant: RuntimeVariant }) {
  const checked = variant['Is Checked'] === 'True';
  const disabled = variant.State === 'Disabled';
  return (
    <Radio.Root size={selectionSize(variant)} defaultValue={checked ? 'choice' : ''}>
      <Radio.Item aria-label="Radio" value="choice" disabled={disabled}>
        <Radio.ItemControl {...interactionProps(variant)}>
          <Radio.Indicator />
        </Radio.ItemControl>
      </Radio.Item>
    </Radio.Root>
  );
}

export function SwitchExample({ variant }: { variant: RuntimeVariant }) {
  const checked = variant['Is On'] === 'True';
  const disabled = variant.State === 'Disabled';
  return (
    <Switch.Root size={selectionSize(variant)} defaultChecked={checked} disabled={disabled}>
      <Switch.Control {...interactionProps(variant)}>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.HiddenInput aria-label="Switch" />
    </Switch.Root>
  );
}

export function ChipsExample({ variant }: { variant: RuntimeVariant }) {
  const layout = variantValue(variant.Layout) === 'single-row' ? 'single-row' : 'wrap';
  const size = (variant.Size ?? '700') as '200' | '300' | '400' | '500' | '600' | '700';
  return (
    <Chips.Root
      aria-label="Choices"
      intent={variantValue(variant.Intent) === 'brand' ? 'brand' : 'neutral'}
      size={size}
      layout={layout}
      defaultValue={['selected']}
      width={252}
    >
      <Chips.Items>
        <Chips.Item value="selected">
          <Chips.Item.Label>Selected</Chips.Item.Label>
        </Chips.Item>
        <Chips.Item value="unselected">
          <Chips.Item.Label>Unselected</Chips.Item.Label>
        </Chips.Item>
      </Chips.Items>
    </Chips.Root>
  );
}

function SegmentItem({ value, label }: { value: string; label: string }) {
  return (
    <SegmentedControl.Item value={value}>
      <SegmentedControl.Item.Control>
        <SegmentedControl.Item.Content>
          <SegmentedControl.Item.Label>{label}</SegmentedControl.Item.Label>
        </SegmentedControl.Item.Content>
      </SegmentedControl.Item.Control>
    </SegmentedControl.Item>
  );
}

export function SegmentedControlExample({ variant }: { variant: RuntimeVariant }) {
  const count = Number(variant.Segments ?? '2');
  const options = Array.from({ length: count }, (_, index) => `option-${index + 1}`);
  return (
    <SegmentedControl.Root
      size={(variant.Size ?? '700') as SegmentSize}
      defaultValue="option-1"
      width={538}
      aria-label="Options"
    >
      {options.map((value, index) => (
        <SegmentItem key={value} value={value} label={`Option ${index + 1}`} />
      ))}
    </SegmentedControl.Root>
  );
}

export function TabExample({ variant }: { variant: RuntimeVariant }) {
  const selected = variant['Is Selected'] === 'True';
  return (
    <Tabs.Root
      size={(variant.Size ?? '700') as TabSize}
      defaultValue={selected ? 'target' : 'other'}
      width={400}
    >
      <Tabs.List>
        <Tabs.Trigger value="target" {...interactionProps(variant)}>
          <Tabs.TriggerLabel>Label</Tabs.TriggerLabel>
        </Tabs.Trigger>
        <Tabs.Trigger value="other">
          <Tabs.TriggerLabel>Other</Tabs.TriggerLabel>
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Separator aria-hidden="true" />
    </Tabs.Root>
  );
}

export function TabsExample() {
  return (
    <Tabs.Root size="700" defaultValue="first" width={400}>
      <Tabs.List>
        <Tabs.Trigger value="first">
          <Tabs.TriggerLabel>Tab 1</Tabs.TriggerLabel>
        </Tabs.Trigger>
        <Tabs.Trigger value="second">
          <Tabs.TriggerLabel>Tab 2</Tabs.TriggerLabel>
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Separator aria-hidden="true" />
    </Tabs.Root>
  );
}
