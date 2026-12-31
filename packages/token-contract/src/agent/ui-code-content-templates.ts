import { UiCodeNeedsInputError } from './ui-code-errors';
import type { UiCodeApiManifest, UiCodeComponentReference } from './ui-code-reference';
import { valueExample, withBoard } from './ui-code-value-templates';

type PublicApi = UiCodeApiManifest['components'][string];
const has = (api: PublicApi, ...parts: string[]): boolean =>
  parts.every((part) => api.parts.includes(part));
const wrap = (name: string, attrs: string, body: string, imports = ''): string =>
  `import { ${name}${imports} } from '@sambl/ui';\n\n<${name}.Root${attrs}>\n${body}\n</${name}.Root>;`;

const imageSource = (source: string): boolean =>
  /^(https?:\/\/|\/|\.\/|\.\.\/)/.test(source) &&
  [...source].every((character) => character.charCodeAt(0) >= 32);

const renderMarkdown = (
  reference: UiCodeComponentReference,
  name: string,
  api: PublicApi,
  inputs: Record<string, string>,
): string => {
  const tag = inputs.tag ?? 'paragraph';
  if (tag === 'image') {
    if (!api.parts.includes('Image')) {
      throw new UiCodeNeedsInputError(`${reference.name} has no public Markdown.Image part.`);
    }
    if (
      !inputs.src ||
      inputs.alt === undefined ||
      (inputs.alt !== '' && !inputs.alt.trim()) ||
      !imageSource(inputs.src)
    ) {
      throw new UiCodeNeedsInputError(
        `${reference.name} tag=image requires --input src=<https URL or relative image path> and --input alt=<description>.`,
      );
    }
    return `import { ${name} } from '@sambl/ui';\n\n<${name}.Image src={${JSON.stringify(inputs.src)}} alt={${JSON.stringify(inputs.alt)}} />;`;
  }
  const part =
    tag === 'paragraph' ? 'Paragraph' : tag.match(/^h[1-5]$/) ? `Heading${tag[1]}` : null;
  if (!part || !api.parts.includes(part)) {
    throw new UiCodeNeedsInputError(
      `${reference.name} supports --input tag=paragraph|h1|h2|h3|h4|h5.`,
    );
  }
  return `import { ${name} } from '@sambl/ui';\n\n<${name}.${part}>Project notes</${name}.${part}>;`;
};

function rowExample(name: 'Cell' | 'List', body: string, example?: string) {
  const board = example === 'board';
  const imports = board ? `Board, ${name}` : name;
  return valueExample(`import { ${imports} } from '@sambl/ui';`, board ? withBoard(body) : body);
}

export const renderContentTemplate = (
  reference: UiCodeComponentReference,
  name: string,
  attrs: string,
  api: PublicApi,
  inputs: Record<string, string>,
  itemSize?: string,
  parts: readonly string[] = [],
): string | null => {
  if (has(api, 'Img', 'Fallback')) {
    if (
      !inputs.src ||
      inputs.alt === undefined ||
      (inputs.alt !== '' && !inputs.alt.trim()) ||
      !imageSource(inputs.src)
    ) {
      throw new UiCodeNeedsInputError(
        `${reference.name} requires --input src=<https URL or relative image path> and --input alt=<description>.`,
      );
    }
    return wrap(
      name,
      attrs,
      `  <${name}.Img src={${JSON.stringify(inputs.src)}} alt={${JSON.stringify(inputs.alt)}} />${parts.includes('Fallback') ? '\n  <Image.Fallback>Loading image</Image.Fallback>' : ''}`,
    );
  }
  if (has(api, 'Vector')) {
    return `import { ${name} } from '@sambl/ui';\n\n<${name}.Root${attrs} color="colors.content.neutral-primary" />;`;
  }
  if (has(api, 'Graphic', 'MaskedContent')) {
    return wrap(
      name,
      attrs,
      `  <${name}.MaskedContent><${name}.Graphic>\n    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2" /></svg>\n  </${name}.Graphic></${name}.MaskedContent>`,
    );
  }
  if (name === 'Breadcrumbs' && has(api, 'Item', 'List', 'Link', 'Current')) {
    return `import { ChevronRightIcon } from '@sambl/icons';
import { Breadcrumbs, RichIcon } from '@sambl/ui';

<Breadcrumbs.Root${attrs} aria-label="Breadcrumbs">
  <Breadcrumbs.List>
    {['Projects', 'Design'].map((label) => (
      <Breadcrumbs.Item key={label}>
        <Breadcrumbs.Link href={'#' + label.toLowerCase()}>{label}</Breadcrumbs.Link>
        <Breadcrumbs.ItemSeparator aria-hidden="true">
          <RichIcon.Root size="100" backgroundColor="colors.overlay.neutral">
            <RichIcon.MaskedContent>
              <RichIcon.Graphic><ChevronRightIcon size={12} /></RichIcon.Graphic>
            </RichIcon.MaskedContent>
          </RichIcon.Root>
        </Breadcrumbs.ItemSeparator>
      </Breadcrumbs.Item>
    ))}
    <Breadcrumbs.Item>
      <Breadcrumbs.Current aria-current="page" color="colors.content.neutral-secondary">Tokens</Breadcrumbs.Current>
    </Breadcrumbs.Item>
  </Breadcrumbs.List>
</Breadcrumbs.Root>;`;
  }
  if (name === 'List') {
    const itemAttrs = itemSize ? ` size=${JSON.stringify(itemSize)}` : '';
    const row = (title: string, value: string) => `  <List.Item${itemAttrs}>
    <List.Item.TitleContent><List.Item.Title>${title}</List.Item.Title></List.Item.TitleContent>
    <List.Item.ValueContent><List.Item.Value>${value}</List.Item.Value></List.Item.ValueContent>
  </List.Item>`;
    const list = `<List.Root${attrs}>
${row('Project', 'Mobile app')}
${row('Members', '12')}
${row('Access', 'Team only')}
</List.Root>`;
    return rowExample(name, list, inputs.example);
  }
  if (name === 'Cell') {
    const cell = `<Cell.Root${attrs}>
  <Cell.Content>Design workspace</Cell.Content>${parts.includes('Addon') ? '\n  <Cell.Addon>12 members</Cell.Addon>' : ''}
</Cell.Root>`;
    return rowExample(name, cell, inputs.example);
  }
  if (has(api, 'Heading1', 'Paragraph')) {
    return renderMarkdown(reference, name, api, inputs);
  }
  if (name === 'CharacterCount') {
    const count = attrs.includes(' count=') ? '' : ' count={0}';
    const total = attrs.includes(' total=') ? '' : ' total={100}';
    return `import { ${name} } from '@sambl/ui';\n\n<${name}${attrs}${count}${total} />;`;
  }
  return null;
};
