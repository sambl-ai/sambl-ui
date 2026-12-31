import { valueExample, withBoard } from './ui-code-value-templates';

const button = (text: string, more = '') =>
  `<Button.Root type="button"${more}><Button.Label>${text}</Button.Label></Button.Root>`;
export function dialog(name: string, attrs: string) {
  const title = name === 'Fullscreen' ? 'Review project' : 'Share project';
  const close = `<${name}.CloseTrigger asChild>
          <Button.Root type="button" size="300" variant="secondary" intent="neutral" aria-label="Close ${name.toLowerCase()}"><Button.Icon><CloseIcon size={16} aria-hidden="true" /></Button.Icon></Button.Root>
        </${name}.CloseTrigger>`;
  const heading = `<${name}.Title>${title}</${name}.Title>`;
  const nav = name !== 'Modal';
  return `import { CloseIcon } from '@sambl/icons';
import { ${name}, Button${nav ? ', NavBar' : ''} } from '@sambl/ui';

<${name}.Root${attrs}>
  <${name}.Trigger asChild>
    ${button(`Open ${name.toLowerCase()}`)}
  </${name}.Trigger>
  <${name}.Portal>
    <${name}.Backdrop />
    <${name}.Positioner>
      <${name}.Content>
        <${name}.Header>
          ${
            nav
              ? `<NavBar.Root aria-label="Project actions">
            <NavBar.Center variant="prominent">${heading}</NavBar.Center>
            <NavBar.End>${close}</NavBar.End>
          </NavBar.Root>`
              : `${heading}\n          ${close}`
          }
        </${name}.Header>
        <${name}.Body>
          <${name}.Description>Anyone on your team can view this project. Only editors can change its tokens.</${name}.Description>
        </${name}.Body>
        <${name}.Footer>
          <${name}.CloseTrigger asChild>
            ${button('Cancel', ' variant="secondary" intent="neutral"')}
          </${name}.CloseTrigger>
          <${name}.CloseTrigger asChild>${button('Done')}</${name}.CloseTrigger>
        </${name}.Footer>
      </${name}.Content>
    </${name}.Positioner>
  </${name}.Portal>
</${name}.Root>;`;
}

export function indent(source: string, spaces: number) {
  return source.replace(/^/gm, ' '.repeat(spaces));
}

export function dropdown(
  attrs: string,
  custom = false,
  parts: readonly string[] = [],
  disabled = false,
) {
  const body = custom
    ? `<Flex alignItems="center" gap={12}>
  <Dropdown.ItemText>{value}</Dropdown.ItemText>
  <Typography preset="compact.200.default" aria-hidden="true">
    {value === 'Archive' ? 'Move to history' : 'Project'}
  </Typography>
</Flex>`
    : '<Dropdown.ItemText>{value}</Dropdown.ItemText>';
  return `import { Button, Dropdown${custom ? ', Flex, Typography' : ''} } from '@sambl/ui';
import { useState } from 'react';

function Example() {
  const [action, setAction] = useState('No action selected');
${custom ? '  const [open, setOpen] = useState(false);\n' : ''}  return (
    <>
      <Dropdown.Root${attrs}${
        custom
          ? `
        open={open}
        onOpenChange={({ open }) => setOpen(open)}
        positioning={{ placement: 'bottom-start' }}`
          : ''
      }
        onSelect={({ value }) => setAction(value)}
      >
        <Dropdown.Trigger asChild>
          <Button.Root type="button">
            <Button.Label>Open actions</Button.Label>
          </Button.Root>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Positioner>
            <Dropdown.Content>
              <Dropdown.Items>${parts.includes('ItemGroup') ? '\n                <Dropdown.ItemGroup><Dropdown.ItemGroupLabel>Project</Dropdown.ItemGroupLabel>' : ''}
                ${parts.includes('Separator') ? "{['Rename', 'Duplicate']" : "{['Rename', 'Duplicate', 'Archive']"}.map((value) => (
                  <Dropdown.Item key={value} value={value} valueText={value}${disabled ? " disabled={value === 'Duplicate'}" : ''}>
${indent(body, 20)}
                  </Dropdown.Item>
                ))}
              ${parts.includes('ItemGroup') ? '</Dropdown.ItemGroup>' : ''}${parts.includes('Separator') ? '\n                <Dropdown.Separator />\n                <Dropdown.Item value="Archive" valueText="Archive"><Dropdown.ItemText>Archive</Dropdown.ItemText></Dropdown.Item>' : ''}
              </Dropdown.Items>
            </Dropdown.Content>
          </Dropdown.Positioner>
        </Dropdown.Portal>
      </Dropdown.Root>
      <output>{action}</output>
    </>
  );
}

<Example />;`;
}

export function accordion(attrs: string, example?: string) {
  const controlled = example === 'controlled';
  const board = example === 'board';
  const selection = controlled
    ? 'value={value} onValueChange={({ value }) => setValue(value)}'
    : 'defaultValue={[]}';
  const imports = `import { ChevronDownIcon } from '@sambl/icons';
import { Accordion, ${board ? 'Board, ' : ''}Typography } from '@sambl/ui';`;
  const body = `<Accordion.Root${attrs} ${selection} collapsible>
${[
  [
    'styles',
    'Where do component styles come from?',
    'The active Sambl provider reads your token contract.',
  ],
  [
    'theme',
    'How do I switch themes?',
    'Set the theme attribute on the document to one of your project’s theme names.',
  ],
  [
    'export',
    'What does an export include?',
    'A project ZIP contains the contract, reference and platform files.',
  ],
]
  .map(
    ([
      id,
      title,
      description,
    ]) => `  <Accordion.Item value="${id}"${example === 'item-disabled' && id === 'theme' ? ' disabled' : ''}>
    <Typography as="h3" preset="semantic.ui-header-s.accent" margin={0}>
      <Accordion.ItemTrigger type="button" textAlign="left" padding="12px" gap="16px" background="transparent" color="inherit" border={0} font="inherit">
        <Typography preset="text.300.accent">${title}</Typography>
        <Accordion.ItemIndicator as="span" display="inline-flex" flexShrink={0}>
          <Accordion.IndicatorButton>
            <Accordion.IndicatorIcon aria-hidden="true"><ChevronDownIcon size={16} /></Accordion.IndicatorIcon>
          </Accordion.IndicatorButton>
        </Accordion.ItemIndicator>
      </Accordion.ItemTrigger>
    </Typography>
    <Accordion.ItemContent padding="0 12px 16px">
      <Typography as="p" preset="text.300.default" margin={0}>${description}</Typography>
    </Accordion.ItemContent>
  </Accordion.Item>`,
  )
  .join('\n')}
</Accordion.Root>`;
  return valueExample(
    imports,
    board ? withBoard(body) : body,
    controlled ? "['styles']" : undefined,
  );
}
