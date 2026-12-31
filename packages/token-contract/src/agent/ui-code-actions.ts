const icons = (start: boolean, end: boolean) => {
  const names = [start && 'PlusIcon', end && 'ChevronRightIcon'].filter(Boolean);
  return names.length ? `import { ${names.join(', ')} } from '@sambl/icons';\n` : '';
};
export function actionTemplate(
  name: string,
  attrs: string,
  parts: readonly string[],
  preset?: string,
  example?: string,
) {
  if (!['Button', 'FlexButton', 'Badge', 'RichIcon'].includes(name)) return null;
  const has = (key: string) => parts.includes(key);
  const wrapper = (key: string, body: string) => `<${name}.${key}>${body}</${name}.${key}>`;
  if (name === 'RichIcon') return richIcon(attrs, has);
  return actionBody(name, attrs, has, wrapper, preset, example);
}
function richIcon(attrs: string, has: (part: string) => boolean) {
  const image = has('Image');
  const slot = has('Slot');
  const inner = image
    ? '<RichIcon.Image src="/image-example.png" alt="Abstract colorful shapes" />'
    : slot
      ? '<RichIcon.Slot><Typography preset="compact.200.accent">AP</Typography></RichIcon.Slot>'
      : '<RichIcon.Graphic><PlusIcon aria-hidden="true" /></RichIcon.Graphic>';
  return `${icons(!image && !slot, false)}import { RichIcon${slot ? ', Typography' : ''} } from '@sambl/ui';

<RichIcon.Root${attrs} backgroundColor="colors.overlay.neutral">
  <RichIcon.MaskedContent>
    ${inner}
  </RichIcon.MaskedContent>${has('Stroke') ? '\n  <RichIcon.Stroke stroke="currentColor" strokeWidth={1} />' : ''}
</RichIcon.Root>;`;
}
function actionImports(name: string, shortcut: boolean) {
  return `import { ${name}${shortcut ? ', Box' : ''} } from '@sambl/ui';`;
}
function actionBody(
  name: string,
  attrs: string,
  has: (key: string) => boolean,
  wrapper: (key: string, body: string) => string,
  preset?: string,
  example?: string,
) {
  const shortcut = example === 'shortcut';
  const shortcutLayout =
    ' display="inline-flex" alignItems="center" justifyContent="center" gap="0.5em"';
  const shortcutKey =
    '<Box as="kbd" aria-hidden="true" fontFamily="inherit" fontSize="0.75em" lineHeight={1} padding="0.1em 0.3em" border="1px solid currentColor" borderRadius="0.25em">⌘S</Box>';
  const icon = has('Icon') && (name === 'Button' || name === 'FlexButton');
  const start = has('Icon') || example === 'icon-start' || example === 'icons-both';
  const end = example === 'icon-end' || example === 'icons-both';
  const labels: Record<string, string> = {
    Badge: wrapper('Label', 'New'),
    Button: shortcut
      ? `<Button.Label${preset ? ` preset=${JSON.stringify(preset)}` : ''}${shortcutLayout}>Save changes${shortcutKey}</Button.Label>`
      : preset
        ? `<Button.Label preset=${JSON.stringify(preset)}>Save changes</Button.Label>`
        : wrapper('Label', 'Save changes'),
    FlexButton: shortcut ? `Save changes${shortcutKey}` : 'Save changes',
  };
  const label = labels[name];
  const body = [
    start && wrapper('Icon', '<PlusIcon aria-hidden="true" />'),
    (!icon || shortcut) && label,
    end && wrapper('Icon', '<ChevronRightIcon aria-hidden="true" />'),
  ].filter(Boolean);
  const inline = body.length === 1 ? body[0] : `\n    ${body.join('\n    ')}\n  `;
  const content =
    name === 'Button'
      ? body.join('\n  ')
      : `<${name}.Content${preset ? ` preset=${JSON.stringify(preset)}` : ''}${name === 'FlexButton' && shortcut ? shortcutLayout : ''}>${inline}</${name}.Content>`;
  const accessible = icon && !shortcut ? ' aria-label="Add project"' : '';
  return `${icons(start, end)}${actionImports(name, shortcut)}

<${name}.Root${attrs}${accessible}>
  ${content}
</${name}.Root>;`;
}
