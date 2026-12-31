import { UiCodeSelectionError } from './ui-code-errors';
import { notificationExamples, notificationTemplate } from './ui-code-notifications';

export const supportsExampleParts = (name: string) =>
  [
    'toast',
    'tooltip',
    'field',
    'input',
    'inline-input',
    'textarea',
    'chips',
    'segmented-control',
    'slider',
    'cell',
    'tabs',
  ].includes(name);

const buttonExamples = ['icon-start', 'icon-end', 'icons-both', 'shortcut'];
export const compositionExamples: Record<string, readonly string[]> = {
  ...notificationExamples,
  accordion: ['board', 'item-disabled', 'controlled'],
  cell: ['board'],
  list: ['board'],
  progress: ['controlled'],
  tabs: ['item-disabled', 'controlled'],
  slider: ['range', 'controlled'],
  loader: ['custom'],
  button: buttonExamples,
  'flex-button': buttonExamples,
  tooltip: ['top', 'right', 'bottom', 'left'].flatMap((side) => [
    side,
    `${side}-start`,
    `${side}-end`,
  ]),
  checkbox: ['custom', 'controlled', 'controlled-group'],
  radio: ['single', 'column', 'custom', 'item-disabled', 'controlled'],
  chips: ['size', 'intent', 'background', 'item-disabled', 'controlled'],
  select: ['grouped', 'custom', 'item-loading', 'controlled'],
  switch: ['controlled'],
  'segmented-control': ['item-disabled', 'controlled'],
  dropdown: ['custom', 'item-disabled'],
  field: [
    'controlled',
    'password',
    'search',
    'phone',
    'validation',
    'textarea',
    'inline',
    'masked',
    'unit',
  ],
  input: ['controlled', 'masked', 'currency', 'currency-render-props', 'unit', 'unit-render-props'],
  'inline-input': [
    'no-placeholder',
    'unit',
    'unit-render-props',
    'currency-render-props',
    'controlled',
    'masked',
    'currency',
  ],
  textarea: [
    'masked',
    'fixed',
    'unlimited',
    'addon',
    'controlled',
    'unit',
    'unit-render-props',
    'currency',
    'currency-render-props',
  ],
  'tab-bar': ['icons-horizontal', 'icons-vertical'],
  icon: ['packs', 'mono', 'color', 'stock', 'project'],
};

export const renderExample = (
  name: string,
  attrs: string,
  example: string | undefined,
  parts: readonly string[],
  intent: string,
) => {
  if (example === undefined && !Object.hasOwn(notificationExamples, name)) return null;
  const legacyCategories = name === 'chips' && example === 'categories';
  if (example !== undefined && !legacyCategories && !compositionExamples[name]?.includes(example))
    throw new UiCodeSelectionError(
      `Choose one ${name} example (${compositionExamples[name]?.join(', ')}).`,
    );
  if (parts.length && !supportsExampleParts(name))
    throw new UiCodeSelectionError(`Choose the ${name} example without additional parts.`);
  if (name === 'loader' && example === 'custom')
    return `import { Loader } from '@sambl/ui';

<Loader.Root${attrs} role="status" aria-label="Loading">
  <Loader.Track color="#d9cffa">
    <Loader.Indicator color="#6737c8" />
  </Loader.Track>
</Loader.Root>;`;
  if (Object.hasOwn(notificationExamples, name))
    return notificationTemplate(name, attrs, example, intent, parts);
  return name === 'icon' && example ? iconExample(example) : null;
};

function iconGallery(example: string) {
  const packs = [
    { path: 'mono', icons: 'MonoIcons' },
    { path: 'color', icons: 'ColorIcons' },
  ].filter(({ path }) => example === 'packs' || path === example);
  return [
    ...packs.map(({ path, icons }) => `import * as ${icons} from '@sambl/icons/${path}';`),
    "import { Box, Typography, VStack } from '@sambl/ui';",
    '',
    '<VStack width="100%" gap="32px">',
    ...packs.map(
      ({ path, icons }) => `  <VStack as="section" gap="16px" aria-label="@sambl/icons/${path}">
    <Typography as="h2" preset="compact.300.accent">@sambl/icons/${path}</Typography>
    <Box display="grid" gridTemplateColumns="repeat(auto-fit, minmax(min(100%, 10rem), 1fr))" columnGap="12px" rowGap="24px" width="100%">
      {Object.entries(${icons}).map(([name, Graphic]) => (
        <VStack key={name} gap="8px" alignItems="center" minWidth={0}>
          <Graphic size={32} aria-hidden="true" />
          <Typography preset="compact.200.default" textAlign="center" overflowWrap="anywhere">{name}</Typography>
        </VStack>
      ))}
    </Box>
  </VStack>`,
    ),
    '</VStack>;',
  ].join('\n');
}

function iconExample(example: string) {
  if (example === 'packs' || example === 'mono' || example === 'color') return iconGallery(example);
  const stock = example !== 'project';
  const local = example !== 'stock';
  return [
    "import { HStack, Typography, VStack } from '@sambl/ui';",
    ...(stock ? ["import { PlusIcon as SamblPlus } from '@sambl/icons';"] : []),
    ...(local ? ["import { PlusIcon as ProjectPlus } from './icons';"] : []),
    '',
    '<HStack gap="24px" flexWrap="wrap" justifyContent="center">',
    ...[...(stock ? ['Sambl'] : []), ...(local ? ['Project'] : [])].map(
      (source) => `  <VStack gap="8px" alignItems="center">
    <${source}Plus size={36} title="Add" />
    <Typography preset="compact.250.accent">${source}</Typography>
  </VStack>`,
    ),
    '</HStack>;',
  ].join('\n');
}
