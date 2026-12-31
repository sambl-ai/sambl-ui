import {
  checkboxExample,
  chipsExample,
  radioTemplate,
  segmentedExample,
  switchExample,
} from './ui-code-choices';
import { accordion, dialog, dropdown } from './ui-code-compositions';
import type { UiCodeApiManifest } from './ui-code-reference';
import { selectExample } from './ui-code-select';
import { sliderTemplate } from './ui-code-slider';
import { progressTemplate, tabsTemplate } from './ui-code-value-templates';

type PublicApi = UiCodeApiManifest['components'][string];
const has = (api: PublicApi, ...parts: string[]): boolean =>
  parts.every((part) => api.parts.includes(part));

const wrap = (name: string, attrs: string, body: string, extra = ''): string =>
  `import { ${name}${extra} } from '@sambl/ui';\n\n<${name}.Root${attrs}>\n${body}\n</${name}.Root>;`;

export const renderControl = (
  name: string,
  attrs: string,
  api: PublicApi,
  item?: Record<string, string>,
  inputs: Record<string, string> = {},
  parts: readonly string[] = [],
): string | null => {
  const example = inputs.example;
  if (name === 'Slider') return sliderTemplate(attrs, inputs, parts);
  const hasPart = (key: string) => parts.includes(key);
  const glyph = parts.some((p) => ['Item.Icon', 'TriggerIcon'].includes(p));
  const withIcon = (code: string) =>
    glyph ? `import { PlusIcon } from '@sambl/icons';\n${code}` : code;
  if (name === 'Accordion') return accordion(attrs, example);
  if (name === 'Progress') return progressTemplate(attrs, example);
  if (name === 'Tabs') return withIcon(tabsTemplate(attrs, example, hasPart('TriggerIcon')));
  if (name === 'Chips' && has(api, 'Items', 'Item'))
    return withIcon(chipsExample(attrs, example, hasPart('Item.Icon'), item));
  if (name === 'Radio') return radioTemplate(attrs, example);
  if (name === 'Checkbox') return checkboxExample(attrs, example);
  if (name === 'SegmentedControl' && has(api, 'Item', 'Item.Control', 'Item.Content', 'Item.Label'))
    return withIcon(segmentedExample(attrs, example, hasPart('Item.Icon')));
  if (has(api, 'Item', 'ItemControl', 'ItemText', 'Label') && !has(api, 'Trigger')) {
    return wrap(
      name,
      `${attrs} aria-label="Choices" defaultValue="one"`,
      `  <${name}.Item value="one">\n    <${name}.ItemControl />\n    <${name}.ItemText>Monthly</${name}.ItemText>\n  </${name}.Item>\n  <${name}.Item value="two"><${name}.ItemControl /><${name}.ItemText>Yearly</${name}.ItemText></${name}.Item>`,
    );
  }
  if (name === 'Switch' && has(api, 'Control', 'Thumb', 'HiddenInput'))
    return switchExample(attrs, example === 'controlled');
  if (has(api, 'Items', 'Item', 'ItemLabel')) {
    return wrap(
      name,
      `${attrs} defaultValue={['one']}`,
      `  <${name}.Items>\n    <${name}.Item value="one"><${name}.ItemLabel>One</${name}.ItemLabel></${name}.Item>\n    <${name}.Item value="two"><${name}.ItemLabel>Two</${name}.ItemLabel></${name}.Item>\n  </${name}.Items>`,
    );
  }
  return null;
};

export const renderOverlayTemplate = (
  name: string,
  attrs: string,
  api: PublicApi,
  selectedParts: readonly string[],
  placement?: string,
): string | null => {
  if (has(api, 'HiddenSelect', 'Item', 'ItemText', 'Trigger', 'Portal'))
    return selectExample(attrs, placement, selectedParts);
  if (name === 'Dropdown')
    return dropdown(attrs, placement === 'custom', selectedParts, placement === 'item-disabled');
  if (has(api, 'Trigger', 'Portal', 'Backdrop', 'Positioner', 'Content', 'Title', 'CloseTrigger'))
    return dialog(name, attrs);
  if (name === 'Tooltip')
    return `import { Tooltip, Button } from '@sambl/ui';

<Tooltip.Root${attrs}${placement ? ` positioning={{ placement: '${placement}' }}` : ''}>
  <Tooltip.Trigger asChild>
    <Button.Root type="button"><Button.Label>Invite members</Button.Label></Button.Root>
  </Tooltip.Trigger>
  <Tooltip.Portal>
    <Tooltip.Positioner>
      <Tooltip.Content>${selectedParts.includes('Arrow') ? '\n        <Tooltip.Arrow><Tooltip.ArrowTip /></Tooltip.Arrow>' : ''}
        <Tooltip.Panel>
          <Tooltip.Text>Only editors can invite new members.</Tooltip.Text>
        </Tooltip.Panel>
      </Tooltip.Content>
    </Tooltip.Positioner>
  </Tooltip.Portal>
</Tooltip.Root>;`;
  return null;
};
