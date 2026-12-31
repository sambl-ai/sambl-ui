export function withBoard(element: string) {
  return `<Board.Root width="100%">
  <Board.Items minHeight={0}>
    ${element}
  </Board.Items>
</Board.Root>`;
}

export function valueExample(imports: string, element: string, state?: string) {
  if (!state) return `${imports}\n\n${element};`;
  return `${imports}
import { useState } from 'react';

function Example() {
  const [value, setValue] = useState(${state});
  return (
    ${element}
  );
}

<Example />;`;
}

export function tabsTemplate(attrs: string, example: string | undefined, icon: boolean) {
  const controlled = example === 'controlled';
  const selection = controlled
    ? 'value={value} onValueChange={({ value }) => setValue(value)}'
    : 'defaultValue="one"';
  return valueExample(
    "import { Tabs } from '@sambl/ui';",
    `<Tabs.Root${attrs} ${selection}>
  <Tabs.List aria-label="Panels">
    <Tabs.Trigger value="one">${icon ? '<Tabs.TriggerIcon><PlusIcon aria-hidden="true" /></Tabs.TriggerIcon>' : ''}One</Tabs.Trigger>
    <Tabs.Trigger value="two"${example === 'item-disabled' ? ' disabled' : ''}>Two</Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="one">First panel</Tabs.Content>
  <Tabs.Content value="two">Second panel</Tabs.Content>
</Tabs.Root>`,
    controlled ? "'one'" : undefined,
  );
}

export function progressTemplate(attrs: string, example?: string) {
  const controlled = example === 'controlled';
  const element = `<Progress.Root${attrs} value={${controlled ? 'value' : '65'}} width="min(100%, 320px)">
    <Flex justifyContent="space-between" gap="12px" marginBottom="8px">
      <Progress.Label>Uploading files</Progress.Label>
      <Progress.ValueText />
    </Flex>
    <Progress.Track><Progress.Range /></Progress.Track>
  </Progress.Root>`;
  const imports = `import { Progress, Flex${controlled ? ', Button' : ''} } from '@sambl/ui';`;
  return controlled
    ? valueExample(
        imports,
        `<Flex flexDirection="column" gap="16px" width="min(100%, 320px)">
  ${element}
  <Button.Root type="button" size="400" onClick={() => setValue(value === 100 ? 0 : Math.min(100, value + 10))}>
    <Button.Label>{value === 100 ? 'Restart' : 'Advance 10%'}</Button.Label>
  </Button.Root>
</Flex>`,
        '40',
      )
    : valueExample(imports, element);
}
