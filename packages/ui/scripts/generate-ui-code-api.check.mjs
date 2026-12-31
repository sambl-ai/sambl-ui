import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { compileUiConfig, createUiRuntimeConfig } from '@sambl/ui-config';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'scripts/generate-ui-code-api.mjs');
const output = join(root, 'dist/ui-code-api.json');

test('public compound API manifest is complete and deterministic', async () => {
  execFileSync(process.execPath, [script], { cwd: root });
  const first = await readFile(output, 'utf8');
  execFileSync(process.execPath, [script], { cwd: root });
  assert.equal(await readFile(output, 'utf8'), first);

  const manifest = JSON.parse(first);
  assert.equal(manifest.schemaVersion, 1);
  const packageInfo = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  assert.deepEqual(manifest.package, { name: packageInfo.name, version: packageInfo.version });
  assert.ok(Object.keys(manifest.components).length >= 49);
  for (const name of ['ItemStart', 'ItemBody', 'ItemEnd', 'ClearTrigger'])
    assert.equal(manifest.components.select.parts.includes(name), false);
  const flag = { type: 'boolean', values: ['true', 'false'] };
  for (const name of ['checkbox', 'radio'])
    assert.ok(
      !manifest.components[name].parts.some((part) => ['Label', 'ItemText'].includes(part)),
    );
  assert.deepEqual(manifest.components.chips.parts, [
    'Root',
    'Items',
    'Item',
    'Item.Content',
    'Item.Label',
    'Item.Icon',
  ]);
  assert.deepEqual(manifest.components.button, {
    props: { disabled: flag, loading: flag },
    exportName: 'Button',
    parts: ['Root', 'Label', 'Icon'],
    rootElement: 'button',
  });
  assert.deepEqual(manifest.components.list.parts, [
    'Root',
    'Item',
    'Item.TitleContent',
    'Item.Title',
    'Item.ValueContent',
    'Item.Value',
  ]);
  assert.deepEqual(
    manifest.components['segmented-control'].parts.filter((name) => name.startsWith('Item.')),
    ['Item.Content', 'Item.Label', 'Item.Control', 'Item.Icon'],
  );
  assert.equal(manifest.components.segment, undefined);
  const editorParts = ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'];
  for (const name of ['input', 'textarea', 'inline-input']) {
    assert.deepEqual(manifest.components[name].parts, editorParts, name);
    assert.deepEqual(manifest.components[name].props.showMask, flag, name);
    assert.equal(manifest.components[name].partProps?.Control, undefined, name);
    for (const hidden of [
      'Control',
      'Content',
      'Value',
      'Icon',
      'Placeholder',
      'Cursor',
      'Mask',
      'Prefix',
      'Postfix',
    ])
      assert.equal(manifest.components[name].parts.includes(hidden), false, `${name}.${hidden}`);
  }
  assert.equal(manifest.components.textarea.rootElement, 'div');
  assert.deepEqual(manifest.components.textarea.props.readOnly, flag);
  assert.deepEqual(manifest.components.textarea.props.autoResize, flag);
  for (const key of ['rows', 'maxRows'])
    assert.deepEqual(manifest.components.textarea.props[key], {
      type: 'number',
      values: [],
    });
  assert.deepEqual(manifest.components['character-count'].parts, []);
  assert.equal(manifest.components['character-count'].rootElement, 'output');
  assert.deepEqual(Object.keys(manifest.components['character-count'].props), [
    'count',
    'total',
    'error',
  ]);
  assert.equal(manifest.components['input-addon-start'], undefined);
  assert.equal(manifest.components['input-addon-end'], undefined);
  assert.deepEqual(manifest.components.icon, { exportName: 'Icon', parts: [] });
  for (const name of ['box', 'flex', 'vstack', 'hstack']) {
    assert.equal(manifest.components[name].rootElement, 'div', name);
  }
  assert.deepEqual(manifest.components.typography.parts, []);
  assert.deepEqual(manifest.components.link, { exportName: 'Link', parts: [], rootElement: 'a' });
  assert.deepEqual(manifest.components['semantic-text'], {
    exportName: 'SemanticText',
    parts: [],
    rootElement: 'div',
  });
  assert.deepEqual(manifest.components.separator, {
    exportName: 'Separator',
    parts: [],
    rootElement: 'hr',
    props: { direction: { values: ['horizontal', 'vertical'] } },
  });
  assert.deepEqual(manifest.components['notification-provider'], {
    exportName: 'NotificationProvider',
    parts: [],
  });
  assert.equal(manifest.components['create-toaster'], undefined);
  assert.deepEqual(manifest.components.toast.parts, ['Root', 'Label', 'Icon']);
  assert.deepEqual(manifest.components.chips.props.multiple, flag);
  assert.ok(manifest.components.accordion.parts.includes('ItemTrigger'));
  assert.ok(manifest.components.accordion.parts.includes('ItemContent'));
  assert.deepEqual(manifest.components.board, {
    exportName: 'Board',
    parts: ['Root', 'Items'],
    rootElement: 'div',
  });
  assert.deepEqual(manifest.components.tappable, {
    exportName: 'Tappable',
    props: { disabled: flag },
    parts: [],
    rootElement: 'button',
  });
  for (const key of [
    'accordion-button',
    'breadcrumb',
    'input-addon-start',
    'input-addon-end',
    'list-item',
    'progress-bar',
    'select-custom-item',
    'select-item',
    'tab',
    'tab-bar-group',
    'tab-bar-item',
    'tooltip-content',
  ])
    assert.equal(manifest.components[key], undefined, key);
  assert.equal(manifest.components.progress.exportName, 'Progress');
  assert.deepEqual(manifest.components.shape.props.shape.values, [
    'squircle',
    'circle',
    'rectangle',
  ]);
  assert.deepEqual(manifest.components['rich-icon'].props.shape.values, [
    'circle',
    'rectangle',
    'squircle',
  ]);
  assert.equal(manifest.components['rich-icon'].props.shape.acceptsCustom, true);
  assert.deepEqual(manifest.components.image.props.aspectRatio.values, [
    '1:1',
    '2:3',
    '3:2',
    '16:9',
    'Custom',
  ]);
  assert.deepEqual(manifest.components.chips.props.layout.values, ['wrap', 'single-row']);
  assert.deepEqual(manifest.components['nav-bar'].partProps.Center.variant.values, [
    'default',
    'prominent',
    'custom',
    'empty',
  ]);
  for (const name of ['modal', 'popup', 'fullscreen']) {
    for (const part of ['Header', 'Body', 'Footer']) {
      assert.ok(manifest.components[name].parts.includes(part), `${name}.${part}`);
    }
  }
  for (const name of ['chip', 'phone-field', 'search-field', 'password-field'])
    assert.equal(manifest.components[name], undefined);
  assert.equal(manifest.components.chips.axisSources.intent, 'items.chip');
  assert.equal(manifest.components.chips.props.intent, undefined);
  assert.equal(manifest.components.chips.partProps.Item.intent, undefined);
  for (const name of ['field-wrapper', 'masked-field', 'textarea-field', 'text-field'])
    assert.equal(manifest.components[name], undefined, name);
  assert.deepEqual(manifest.components.field.parts, [
    'Root',
    'LabelRow',
    'Label',
    'LabelEnd',
    'Control',
    'ClearTrigger',
    'Supporting',
    'SupportingStart',
    'SupportingEnd',
  ]);
  assert.deepEqual(manifest.components.field.props.error, { ...flag, acceptsCustom: true });
  for (const name of ['StartElement', 'EndElement'])
    assert.equal(manifest.components.input.parts.includes(name), false);
});
test('selects transitive recipes for a static project and detects stale selection', async (t) => {
  const temp = join(root, '.temp');
  await mkdir(temp, { recursive: true });
  const cwd = await mkdtemp(join(temp, 'recipe-test-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const run = (...flags) =>
    execFileSync(
      process.execPath,
      [join(root, 'scripts/recipes.mjs'), '--platform', '.', ...flags],
      { cwd, encoding: 'utf8', stdio: 'pipe' },
    );
  await writeFile(join(cwd, 'tsconfig.json'), JSON.stringify({ include: ['*.ts'] }));
  await writeFile(join(cwd, 'sambl.css'), '');
  await writeFile(
    join(cwd, 'recipes.ts'),
    ['button', 'loader', 'chips', 'chip']
      .map((name) => `export const ${name}={${name}: {}};`)
      .join('\n'),
  );
  const page = join(cwd, 'page.ts');
  await writeFile(
    page,
    "import '@sambl/ui'; import { Button as Submit, type Chips } from '@sambl/ui';",
  );
  assert.deepEqual(JSON.parse(run()).recipes, ['button', 'loader']);
  run('--check');
  await writeFile(page, "import {Chips} from '@sambl/ui';");
  assert.throws(() => run('--check'), /selection is stale/);
  assert.deepEqual(JSON.parse(run()).recipes, ['chip', 'chips']);
  await writeFile(page, "import * as kit from '@sambl/ui';");
  assert.throws(() => run(), /Use named/);
});

test('the selective runtime matches every public component’s generated import graph', async () => {
  const dependencies = JSON.parse(
    await readFile(join(root, 'src/generated/recipe-dependencies.json'), 'utf8'),
  );
  const { components } = JSON.parse(await readFile(output, 'utf8'));
  const compiled = compileUiConfig(createDefaultTokenContract(), {}, { platform: 'web' });
  for (const [key, { exportName }] of Object.entries(components)) {
    for (const name of new Set([key, exportName])) {
      const config = createUiRuntimeConfig(compiled, { components: [name] });
      assert.deepEqual(
        Object.keys(config.recipeDefinitions).sort(),
        dependencies[exportName],
        name,
      );
    }
  }
});
