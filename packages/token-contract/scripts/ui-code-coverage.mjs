import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDefaultTokenContract } from '../dist/defaults.js';
import {
  compositionExamples,
  createUiCodeReferenceSnapshot,
  runUiCode,
  uiPartCombinations,
} from '../dist/ui-code.js';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const storybookRoot = resolve(packageRoot, '../../apps/ui-storybook');
const requireFromUiDocs = createRequire(join(storybookRoot, 'package.json'));
const { transformWithOxc } = await import(pathToFileURL(requireFromUiDocs.resolve('vite')).href);
const uiManifestPath = resolve(packageRoot, '../ui/dist/ui-code-api.json');
const manifest = JSON.parse(await readFile(uiManifestPath, 'utf8'));
const snapshot = createUiCodeReferenceSnapshot(createDefaultTokenContract(), manifest);
const sources = new Map();
const exclusions = [];
const withInputs = [];
const variants = [];

for (const name of Object.keys(manifest.components).sort()) {
  const inputs = name === 'image' ? { src: '/example.png', alt: 'Example image' } : undefined;
  const result = runUiCode(
    { schemaVersion: 1, action: 'code', component: name, selection: { inputs } },
    snapshot,
  );
  if (!result.ok) {
    exclusions.push({ name, diagnostic: result.diagnostics[0] });
    continue;
  }
  if (inputs) withInputs.push(name);
  sources.set(`${name}.tsx`, result.data.code);
}
function states([name, api]) {
  const booleanProps = (props) =>
    Object.fromEntries(
      Object.entries(props ?? {})
        .filter(([, detail]) => detail.type === 'boolean')
        .map(([key]) => [key, 'true']),
    );
  const props = booleanProps(api.props);
  const partProps = Object.fromEntries(
    Object.entries(api.partProps ?? {})
      .map(([part, defs]) => [part, booleanProps(defs)])
      .filter(([, flags]) => Object.keys(flags).length),
  );
  return Object.keys(props).length || Object.keys(partProps).length
    ? [[name, { props, partProps }, `${name}-states`]]
    : [];
}
for (const [name, selection, fileName] of [
  ...Object.entries(manifest.components).flatMap(states),
  ...Object.entries(manifest.components).flatMap(([name, api]) =>
    uiPartCombinations(name, api.parts).map((parts) => [
      name,
      { parts, inputs: name === 'image' ? { src: '/example.png', alt: 'Example' } : undefined },
      [name, ...parts].join('-'),
    ]),
  ),
  [
    'tooltip',
    { inputs: { example: 'right-start' }, parts: ['Arrow'], props: { openDelay: '0' } },
    'tooltip-arrow',
  ],
  ['typography', { props: { preset: 'display.500.accent' } }, 'typography-preset'],
  [
    'button',
    { inputs: { example: 'icon-end' }, partProps: { Label: { preset: 'compact.300.accent' } } },
    'button-preset',
  ],
  ...[
    'checkbox',
    'radio',
    'chips',
    'switch',
    'select',
    'segmented-control',
    'slider',
    'progress',
    'loader',
    'tabs',
    'accordion',
    'list',
    'cell',
  ].flatMap((family) =>
    compositionExamples[family].map((example) => [
      family,
      { inputs: { example } },
      `${family}-${example}`,
    ]),
  ),
  ...[
    'controlled',
    'password',
    'search',
    'phone',
    'validation',
    'textarea',
    'inline',
    'masked',
    'unit',
  ].map((example) => ['field', { inputs: { example } }, `field-${example}`]),
  ['textarea', { inputs: { example: 'controlled' } }, 'textarea-controlled'],
  ['textarea', { inputs: { example: 'fixed' }, props: { rows: '6' } }, 'textarea-fixed'],
  [
    'textarea',
    {
      inputs: { example: 'addon' },
      parts: ['AddonStart'],
      props: { rows: '2', maxRows: '4' },
    },
    'textarea-addon',
  ],
  ['inline-input', { inputs: { example: 'unit' } }, 'inline-unit'],
  ['inline-input', { inputs: { example: 'unit-render-props' } }, 'inline-unit-render-props'],
  [
    'input',
    {
      inputs: { example: 'unit' },
      parts: ['AddonStart'],
      props: { symbolPlacement: 'start' },
    },
    'input-unit',
  ],
  [
    'textarea',
    {
      inputs: { example: 'unit' },
      parts: ['AddonStart', 'AddonEnd'],
      props: { symbolPlacement: 'end' },
      partProps: {
        AddonStart: { alignSelf: 'flex-start' },
        AddonEnd: { alignSelf: 'flex-end' },
      },
    },
    'textarea-unit',
  ],
  [
    'inline-input',
    {
      inputs: { example: 'unit' },
      parts: ['AddonStart'],
      props: { symbolPlacement: 'start' },
    },
    'inline-unit-start',
  ],
  [
    'field',
    { inputs: { example: 'textarea' }, parts: ['Textarea.AddonStart', 'Textarea.AddonEnd'] },
    'field-textarea-addons',
  ],
  ['inline-input', { inputs: { example: 'no-placeholder' } }, 'inline-empty'],
  [
    'character-count',
    { props: { count: '3', total: '20', error: 'true' } },
    'character-count-error',
  ],
  ...['input', 'inline-input', 'textarea'].map((family) => [
    family,
    {
      inputs: { example: 'masked' },
      props: { showMask: 'true' },
      parts: ['AddonEnd', 'ClearTrigger'],
    },
    `${family}-masked-guide`,
  ]),
  ...['input', 'inline-input'].flatMap((family) =>
    ['controlled', 'masked', 'currency'].map((example) => [
      family,
      { inputs: { example } },
      `${family}-${example}`,
    ]),
  ),
  [
    'field',
    {
      inputs: { example: 'search', loading: 'true', label: 'false' },
      parts: ['SupportingEnd', 'Input.AddonEnd'],
    },
    'field-search-loading',
  ],
  [
    'field',
    {
      parts: [
        'LabelEnd',
        'SupportingStart',
        'SupportingEnd',
        'Input.AddonStart',
        'Input.AddonEnd',
        'ClearTrigger',
      ],
    },
    'field-all-parts',
  ],
  ['snackbar', { inputs: { example: 'connection' } }, 'snackbar-connection'],
  ['icon', { inputs: { example: 'stock' } }, 'icon-stock'],
  [
    'chips',
    {
      dimensions: { intent: 'neutral' },
      partProps: { Item: { size: '400', intent: 'brand', disabled: 'true' } },
    },
    'chips-intent',
  ],
  ['input', { size: '500', parts: ['AddonStart', 'AddonEnd'] }],
  ['list', { size: '600', partProps: { Item: { size: '400' } } }],
  ['select', { parts: ['CustomItem'] }],
  ['markdown', { dimensions: { tag: 'image' }, inputs: { src: '/example.png', alt: 'Example' } }],
  ['shape', { props: { shape: 'circle' } }],
  ['shape', { partProps: { Vector: { shape: 'circle' } } }, 'shape-vector'],
  ['rich-icon', { props: { shape: 'rectangle' } }],
  ['image', { props: { aspectRatio: '16:9' }, inputs: { src: '/example.png', alt: 'Example' } }],
  ['chips', { props: { layout: 'single-row' } }],
  [
    'chips',
    {
      inputs: { example: 'background' },
      dimensions: { intent: 'neutral' },
      partProps: { Item: { intent: 'brand' } },
    },
    'chips-background',
  ],
  ['nav-bar', { partProps: { Center: { variant: 'prominent' } } }],
]) {
  if (selection.props && Object.keys(selection.props).length && !manifest.components[name]?.props)
    continue;
  if (
    selection.partProps &&
    Object.keys(selection.partProps).length &&
    !snapshot.components.find((item) => item.name === name)?.partProps
  )
    throw new Error(`Missing part props for ${name}`);
  const result = runUiCode(
    { schemaVersion: 1, action: 'code', component: name, selection },
    snapshot,
  );
  if (!result.ok) {
    exclusions.push({ name: `${name}:variant`, diagnostic: result.diagnostics[0] });
    continue;
  }
  sources.set(`${fileName ?? name}-variant.tsx`, result.data.code);
  variants.push(fileName ?? name);
}
const temporaryRoot = await mkdtemp(join(tmpdir(), 'sambl-ui-code-coverage-'));
let compilerOutput = '';
try {
  await symlink(join(storybookRoot, 'node_modules'), join(temporaryRoot, 'node_modules'));
  await writeFile(
    join(temporaryRoot, 'tsconfig.json'),
    JSON.stringify({
      extends: join(storybookRoot, 'tsconfig.json'),
      compilerOptions: { incremental: false, noEmit: true },
      include: ['*.tsx'],
    }),
  );
  for (const [name, source] of sources) {
    await transformWithOxc(source, name.replace(/\.tsx$/, '.jsx'));
    await writeFile(join(temporaryRoot, name), source);
  }
  try {
    execFileSync(join(packageRoot, 'node_modules/.bin/tsc'), ['-p', temporaryRoot], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    compilerOutput = `${error.stdout ?? ''}${error.stderr ?? ''}`;
  }
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
const report = {
  schemaVersion: 1,
  publicFamilies: Object.keys(manifest.components).length,
  generated: sources.size,
  withInputs,
  variants,
  exclusions,
  typeErrors: compilerOutput.trim().split('\n').filter(Boolean),
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (exclusions.length || compilerOutput) process.exitCode = 1;
