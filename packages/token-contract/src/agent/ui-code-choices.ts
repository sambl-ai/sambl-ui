export function controlledChoice(header: string, state: string, jsx: string, output: string) {
  return `import { useState } from 'react';
${header}

function Example() {
${state.replace(/^/gm, '  ')}
  return (
    <>
${jsx.replace(/^/gm, '      ')}
      <output>${output}</output>
    </>
  );
}

<Example />;`;
}

const checkedProps =
  'checked={checked} onCheckedChange={({ checked }) => setChecked(checked === true)}';
const checkedState = 'const [checked, setChecked] = useState(true);';

export function checkboxExample(attrs: string, example?: string) {
  const custom = example === 'custom';
  const header = `${custom ? "import { HeartIcon } from '@sambl/icons';\n" : ''}import { Checkbox, Typography } from '@sambl/ui';`;
  const layout = 'display="inline-flex" alignItems="center" gap="12px"';
  if (example === 'controlled-group') {
    return controlledChoice(
      header,
      "const [channels, setChannels] = useState(['Email']);",
      `<Checkbox.Group name="channels" aria-label="Notification channels" value={channels} onValueChange={setChannels} display="flex" gap="20px">
  {['Email', 'SMS'].map((channel) => (
    <Checkbox.Root${attrs} key={channel} value={channel} ${layout}>
      <Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>
      <Typography preset="text.300.default">{channel}</Typography>
    </Checkbox.Root>
  ))}
</Checkbox.Group>`,
      "{channels.join(', ') || 'No notifications'}",
    );
  }
  const controlled = example === 'controlled';
  const jsx = `<Checkbox.Root${attrs} ${controlled ? checkedProps : 'defaultChecked'} ${layout}>
  <Checkbox.Control>
    ${custom ? '<Checkbox.Indicator><HeartIcon aria-hidden="true" /></Checkbox.Indicator>' : '<Checkbox.Indicator />'}
  </Checkbox.Control>
  <Typography preset="text.300.default">${custom ? 'Add to favorites' : 'Send email updates'}</Typography>
</Checkbox.Root>`;
  return controlled
    ? controlledChoice(header, checkedState, jsx, "{checked ? 'Subscribed' : 'Unsubscribed'}")
    : `${header}\n\n${jsx};`;
}

export function switchExample(attrs: string, controlled: boolean) {
  const header = "import { Switch } from '@sambl/ui';";
  const jsx = `<Switch.Root${attrs} ${controlled ? checkedProps : 'defaultChecked'}>
  <Switch.Control><Switch.Thumb /></Switch.Control>
  <Switch.HiddenInput aria-label="${controlled ? 'Notifications' : 'Example switch'}" />
</Switch.Root>`;
  return controlled
    ? controlledChoice(
        header,
        checkedState,
        jsx,
        "{checked ? 'Notifications on' : 'Notifications off'}",
      )
    : `${header}\n\n${jsx};`;
}

export function radioTemplate(attrs: string, example?: string) {
  const items = example === 'single' ? ['Monthly'] : ['Monthly', 'Yearly'];
  const custom = example === 'custom';
  const marker = custom
    ? '<Radio.Indicator><CheckIcon aria-hidden="true" /></Radio.Indicator>'
    : '<Radio.Indicator />';
  const body = items
    .map(
      (
        label,
      ) => `  <Radio.Item value="${label.toLowerCase()}"${example === 'item-disabled' && label === 'Yearly' ? ' disabled' : ''} display="inline-flex" alignItems="center" gap="12px">
    <Radio.ItemControl>
      ${marker}
    </Radio.ItemControl>
    <Typography preset="text.300.default">${label}</Typography>
  </Radio.Item>`,
    )
    .join('\n');
  const controlled = example === 'controlled';
  const value = controlled
    ? "value={cycle} onValueChange={({ value }) => setCycle(value ?? 'monthly')}"
    : 'defaultValue="monthly"';
  const header = `${custom ? "import { CheckIcon } from '@sambl/icons';\n" : ''}import { Radio, Typography } from '@sambl/ui';`;
  const jsx = `<Radio.Root${attrs} aria-label="Billing cycle" ${value} display="flex" gap="20px" flexDirection="${example === 'column' ? 'column' : 'row'}" flexWrap="wrap">
${body}
</Radio.Root>`;
  return controlled
    ? controlledChoice(
        header,
        "const [cycle, setCycle] = useState('monthly');",
        jsx,
        'Billed {cycle}',
      )
    : `${header}\n\n${jsx};`;
}

export function segmentedExample(attrs: string, example: string | undefined, icon: boolean) {
  const controlled = example === 'controlled';
  const item = (
    value: string,
    label: string,
  ) => `  <SegmentedControl.Item value="${value}"${example === 'item-disabled' && value === 'grid' ? ' disabled' : ''}>
    <SegmentedControl.Item.Control>
      <SegmentedControl.Item.Content>
${icon ? '        <SegmentedControl.Item.Icon><PlusIcon aria-hidden="true" /></SegmentedControl.Item.Icon>\n' : ''}        <SegmentedControl.Item.Label>${label}</SegmentedControl.Item.Label>
      </SegmentedControl.Item.Content>
    </SegmentedControl.Item.Control>
  </SegmentedControl.Item>`;
  const header = "import { SegmentedControl } from '@sambl/ui';";
  const value = controlled
    ? "value={view} onValueChange={({ value }) => setView(value ?? 'list')}"
    : 'defaultValue="list"';
  const jsx = `<SegmentedControl.Root${attrs} ${value} aria-label="View">
${item('list', 'List')}
${item('grid', 'Grid')}
</SegmentedControl.Root>`;
  return controlled
    ? controlledChoice(
        header,
        "const [view, setView] = useState('list');",
        jsx,
        "{view === 'list' ? 'List view' : 'Grid view'}",
      )
    : `${header}\n\n${jsx};`;
}

export function chipsExample(
  attrs: string,
  example: string | undefined,
  icon: boolean,
  item: Record<string, string> = {},
) {
  const controlled = example === 'controlled' || example === 'categories';
  const overrides = { ...item };
  if (example === 'size') overrides.size ??= '300';
  if (example === 'intent') overrides.intent ??= 'brand';
  const style = ['size', 'intent']
    .map((key) => (overrides[key] ? ` ${key}=${JSON.stringify(overrides[key])}` : ''))
    .join('');
  const disabled = example === 'item-disabled' && item.disabled === undefined;
  const custom = example === 'background';
  const content = (label: string) =>
    icon
      ? `<Chips.Item.Icon><PlusIcon aria-hidden="true" /></Chips.Item.Icon><Chips.Item.Label>${label}</Chips.Item.Label>`
      : label;
  const design = custom
    ? `<Chips.Item value="design"${style} backgroundColor="colors.background.absinthe-high">
      <Chips.Item.Content color="colors.content.on-absinthe">${content('Design')}</Chips.Item.Content>
    </Chips.Item>`
    : `<Chips.Item value="design"${style}${disabled ? ' disabled' : ''}>${content('Design')}</Chips.Item>`;
  const value = controlled
    ? 'value={categories} onValueChange={({ value }) => setCategories(value)}'
    : `defaultValue={['${disabled ? 'code' : 'design'}']}`;
  const header = "import { Chips } from '@sambl/ui';";
  const group = example === 'intent' && !attrs.includes(' intent=') ? ' intent="neutral"' : '';
  const jsx = `<Chips.Root${attrs}${group} aria-label="Categories" ${value}>
  <Chips.Items>
    ${design}
    <Chips.Item value="code">${content('Code')}</Chips.Item>${controlled ? `\n    <Chips.Item value="books">${content('Books')}</Chips.Item>` : ''}
  </Chips.Items>
</Chips.Root>`;
  return controlled
    ? controlledChoice(
        header,
        "const [categories, setCategories] = useState(['design']);",
        jsx,
        "{categories.join(', ') || 'All categories'}",
      )
    : `${header}\n\n${jsx};`;
}
