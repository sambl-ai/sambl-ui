import { UiCodeSelectionError } from './ui-code-errors';
import type { UiCodeApiManifest } from './ui-code-reference';

type PublicApi = UiCodeApiManifest['components'][string];
const has = (api: PublicApi, ...parts: string[]): boolean =>
  parts.every((part) => api.parts.includes(part));

export const renderStandalonePartTemplate = (
  name: string,
  attrs: string,
  api: PublicApi,
  partProps: Record<string, Record<string, string>>,
): string | null => {
  const shape = partProps.Vector?.shape;
  if (name !== 'Shape' || !has(api, 'Vector') || shape === undefined) return null;
  if (attrs)
    throw new UiCodeSelectionError(
      'Shape.Vector does not receive Root size or other Root attributes. Choose Shape.Root or omit the Root attributes.',
    );
  return `import { Shape } from '@sambl/ui';\n\n<Shape.Vector shape=${JSON.stringify(shape)} display="inline-block" width="5rem" height="5rem" backgroundColor="currentColor" />;`;
};

export const renderNavigationTemplate = (
  name: string,
  attrs: string,
  api: PublicApi,
  partProps: Record<string, Record<string, string>> = {},
  parts: readonly string[] = [],
  example?: string,
): string | null => {
  if (name === 'NavBar' && has(api, 'Start', 'Center', 'End')) {
    const center = Object.entries(partProps.Center ?? {})
      .map(([key, value]) => ` ${key}=${JSON.stringify(value)}`)
      .join('');
    return `import { NavChevronLeftIcon, PlusIcon } from '@sambl/icons';
import { Button, NavBar } from '@sambl/ui';
import { useState } from 'react';

function Example() {
  const pages = ['Projects', 'Connections', 'Account'];
  const [page, setPage] = useState(0);
  return <NavBar.Root${attrs} aria-label="Workspace">
    <NavBar.Start>
      <Button.Root type="button" aria-label="Back" size="300" variant="tertiary" intent="neutral" onClick={() => setPage((page + 2) % 3)}>
        <Button.Icon><NavChevronLeftIcon size={16} aria-hidden="true" /></Button.Icon>
      </Button.Root>
    </NavBar.Start>
    <NavBar.Center${center}><span aria-live="polite">{pages[page]}</span></NavBar.Center>
    <NavBar.End>
      <Button.Root type="button" aria-label="Next" size="300" variant="tertiary" intent="neutral" onClick={() => setPage((page + 1) % 3)}>
        <Button.Icon><PlusIcon size={16} aria-hidden="true" /></Button.Icon>
      </Button.Root>
    </NavBar.End>
  </NavBar.Root>;
}

<Example />;`;
  }
  if (name === 'TabBar') {
    const withIcons = parts.includes('ItemIcon') || example?.startsWith('icons-');
    const direction = example === 'icons-vertical' ? 'column' : 'row';
    const destinations = withIcons
      ? "[{ label: 'Projects', Icon: FolderIcon }, { label: 'Library', Icon: SparkleIcon }, { label: 'Account', Icon: CircleIcon }]"
      : "['Projects', 'Library', 'Account'].map((label) => ({ label }))";
    return `${withIcons ? "import { CircleIcon, FolderIcon, SparkleIcon } from '@sambl/icons';\n" : ''}import { TabBar } from '@sambl/ui';
import { useState } from 'react';

function Example() {
  const [active, setActive] = useState('Projects');
  const destinations = ${destinations};
  return <TabBar.Root${attrs} aria-label="Workspace">
    <TabBar.Groups>
      <TabBar.Group>
        <TabBar.Items>
          {destinations.map(({ label${withIcons ? ', Icon' : ''} }) => (
            <TabBar.Item key={label} href={'#' + label} selected={active === label}
              ${withIcons ? `flexDirection="${direction}"` : ''}
              onClick={(event) => { event.preventDefault(); setActive(label); }}>
              ${withIcons ? '<TabBar.ItemIcon><Icon aria-hidden="true" /></TabBar.ItemIcon>\n              ' : ''}<TabBar.ItemContent>{label}</TabBar.ItemContent>
            </TabBar.Item>
          ))}
        </TabBar.Items>
      </TabBar.Group>
    </TabBar.Groups>
  </TabBar.Root>;
}

<Example />;`;
  }
  if (name === 'Icon' && api.parts.length === 0) {
    return `import { Icon } from '@sambl/ui';

<Icon size={32} viewBox="0 0 24 24" title="Done">
  <path d="m4 12 5 5 11-11" fill="none" stroke="currentColor" strokeWidth="2" />
</Icon>;`;
  }
  if (api.parts.length === 0 && ['Box', 'Flex', 'HStack', 'VStack'].includes(name)) {
    return `import { ${name} } from '@sambl/ui';\n\n<${name}${attrs} gap="12px" padding="16px"><span>Team plan</span> <strong>8 seats</strong></${name}>;`;
  }
  if (name === 'Typography') {
    return `import { Typography } from '@sambl/ui';\n\n<Typography${attrs}>Your team workspace</Typography>;`;
  }
  return null;
};
