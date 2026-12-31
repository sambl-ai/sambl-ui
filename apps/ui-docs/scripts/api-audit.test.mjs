import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import ts from 'typescript-compiler';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (name) =>
  JSON.parse(readFileSync(join(root, 'src/generated/api', `${name}.json`), 'utf8'));
function publicSurface() {
  const path = join(root, '__audit__.mts');
  const options = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    types: ['react'],
  };
  const host = ts.createCompilerHost(options);
  const actual = host.readFile;
  host.readFile = (name) =>
    name === path
      ? "import * as UI from '@sambl/ui'; type Common=UI.SamblStyleProps;"
      : actual(name);
  const program = ts.createProgram([path], options, host);
  const source = program.getSourceFile(path);
  assert.equal(program.getSemanticDiagnostics(source).length, 0);
  const checker = program.getTypeChecker();
  const ui = checker.getTypeAtLocation(source.statements[0].importClause.namedBindings);
  const common = checker.getTypeAtLocation(source.statements[1]);
  return { ui, common, checker };
}
function componentPaths(type, checker, parts = new Map(), prefix = '') {
  const signatures = type.getCallSignatures();
  if (signatures.length) parts.set(prefix || 'Root', signatures);
  for (const member of type.getProperties()) {
    if (
      [
        'displayName',
        'defaultProps',
        'propTypes',
        'prototype',
        'name',
        'length',
        'caller',
        'arguments',
      ].includes(member.name) ||
      member.name.startsWith('__')
    )
      continue;
    const child = checker.getTypeOfSymbol(member);
    if (child.getCallSignatures().length)
      componentPaths(child, checker, parts, [prefix, member.name].filter(Boolean).join('.'));
  }
  return parts;
}
// A graphic overload can expose SVG attributes absent from the text marker.
// Mixed declarations still belong to the public API if Sambl or Ark contributes.
function nativeOnly(prop) {
  return (
    prop.declarations?.length > 0 &&
    prop.declarations.every((declaration) =>
      /\/(?:@types\/react\/[^/]+|lib\.dom)\.d\.[cm]?ts$/.test(declaration.getSourceFile().fileName),
    )
  );
}
function assertDocumented(props, rows, checker, common, where) {
  const names = new Set(rows.map((p) => p.name));
  assert.equal(rows.length, names.size, where);
  for (const row of rows) {
    assert.ok(row.type && row.type !== 'never', `${where}.${row.name}`);
    const prop = props.getProperty(row.name);
    assert.ok(prop, `${where}.${row.name}`);
    assert.ok(['Sambl', 'Ark UI'].includes(row.origin), where);
    assert.ok(!nativeOnly(prop), `${where}.${row.name} is native`);
  }
  // Declaration origin is independent of the generator's property allowlist.
  for (const p of props.getProperties()) {
    if (
      names.has(p.name) ||
      ['ref', 'key', 'className'].includes(p.name) ||
      p.name.startsWith('__')
    )
      continue;
    if (nativeOnly(p)) continue;
    const style = common.getProperty(p.name);
    if (style) {
      const inherited = checker.getTypeOfSymbol(style);
      const specific = checker.getTypeOfSymbol(p);
      if (checker.typeToString(specific).includes('SamblCssProperties')) continue;
      if (
        checker.isTypeAssignableTo(inherited, specific) &&
        checker.isTypeAssignableTo(specific, inherited)
      )
        continue;
    }
    assert.fail(`Missing public prop ${where}.${p.name}`);
  }
}
test('discover compound paths from the installed barrel, compare names with published documentation', () => {
  const { ui, checker, common } = publicSurface();
  let count = 0;
  let properties = 0;
  let overloads = 0;
  const families = Object.values(uiCodeApiManifest.components);
  const pages = readdirSync(join(root, 'src/generated/api')).filter((file) =>
    file.endsWith('.json'),
  );
  assert.deepEqual(pages.sort(), families.map(({ exportName }) => `${exportName}.json`).sort());
  for (const family of families) {
    const name = family.exportName;
    const component = ui.getProperty(name);
    assert.ok(component, name);
    const parts = componentPaths(checker.getTypeOfSymbol(component), checker);
    const docs = read(name);
    const paths = Object.keys(docs).filter(
      (p) => !['createToaster', 'toast', 'toaster'].includes(p),
    );
    assert.deepEqual([...parts.keys()].sort(), paths.sort(), name);
    for (const [part, signatures] of parts) {
      const props = checker.getTypeOfSymbol(signatures.at(-1).parameters[0]);
      assertDocumented(props, docs[part], checker, common, `${name}.${part}`);
      for (const signature of signatures.slice(0, -1)) {
        const variant = checker.getTypeOfSymbol(signature.parameters[0]);
        for (const key of variant.getProperties()) {
          if (!props.getProperty(key.name) && !nativeOnly(key))
            assert.fail(`${name}.${part}.${key.name} exposed by overload only`);
        }
        overloads++;
      }
      count++;
      properties += docs[part].length;
    }
  }
  console.log(
    families.length,
    'families',
    count,
    'render paths',
    overloads,
    'additional overloads',
    properties,
    'properties',
  );
});
test('separates native form details, Ark behavior, call-site defaults and store configuration', () => {
  const prop = (name, part, key) => read(name)[part].find((p) => p.name === key);
  for (const [name, part] of [
    ['Checkbox', 'Control'],
    ['NavBar', 'Root'],
    ['NavBar', 'Center'],
    ['NotificationProvider', 'Root'],
  ]) {
    for (const key of ['defaultChecked', 'defaultValue', 'inputMode', 'onInput', 'onChange'])
      assert.equal(prop(name, part, key), undefined);
  }
  for (const name of ['Popup', 'Modal', 'Fullscreen', 'Tooltip']) {
    // Modal uses Drawer, whose Root lacks the dialog's label prop.
    assert.equal(Boolean(prop(name, 'Root', 'aria-label')), name !== 'Modal', name);
    assert.ok(prop(name, 'Root', 'open').controlled);
    assert.ok(prop(name, 'Root', 'onOpenChange').options.some((p) => p.name === 'open'));
    assert.equal(prop(name, 'Root', 'defaultOpen').type, 'boolean');
  }
  assert.equal(prop('Select', 'Item', 'cell'), undefined);
  assert.ok(prop('Select', 'Item', 'loading'));
  assert.equal(prop('Textarea', 'Root', 'autoResize').type, 'boolean');
  for (const key of ['rows', 'maxRows']) assert.equal(prop('Textarea', 'Root', key).type, 'number');
  assert.ok(prop('Popup', 'CloseTrigger', 'asChild'));
  assert.equal(prop('Chips', 'Root', 'multiple').default, 'false');
  assert.equal(prop('Checkbox', 'Root', 'defaultChecked').origin, 'Ark UI');
  assert.equal(prop('Checkbox', 'Indicator', 'indeterminate').origin, 'Ark UI');
  assert.equal(prop('Accordion', 'IndicatorIcon', 'size').origin, 'Sambl');
  assert.equal(prop('Typography', 'Root', 'preset').required, true);
  assert.equal(prop('Chips', 'Root', 'md'), undefined);
  for (const name of ['Input', 'InlineInput', 'Textarea']) {
    assert.equal(prop(name, 'Root', 'mask').type, 'string | MaskedNumberFormat');
    assert.equal(prop(name, 'Root', 'mask').origin, 'Sambl');
    assert.match(prop(name, 'Root', 'mask').description, /9 = digit/);
    assert.equal(prop(name, 'Root', 'onValueChange').type, '((formatted: string) => void)');
    assert.equal(prop(name, 'Root', 'showMask').type, 'boolean');
    for (const key of ['value', 'defaultValue', 'onChange', 'onInput', 'placeholder'])
      assert.equal(prop(name, 'Root', key), undefined, `${name}.Root.${key} is native`);
    const family = Object.values(uiCodeApiManifest.components).find(
      (component) => component.exportName === name,
    );
    assert.deepEqual(family?.parts, ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger']);
  }
  assert.equal(prop('NotificationProvider', 'createToaster', 'gap').type, 'number');
  assert.equal(prop('NotificationProvider', 'createToaster', 'removeDelay').default, '0');
  assert.equal(prop('NotificationProvider', 'Root', 'label'), undefined);
  assert.equal(prop('NotificationProvider', 'Root', 'aria-label'), undefined);
  for (const key of ['sm', 'md', 'maxLg', 'boxSize']) {
    assert.equal(prop('Image', 'Root', key), undefined, 'Core styles belong in the shared guide');
  }
  assert.equal(prop('Button', 'Root', 'onClick'), undefined);
  assert.equal(prop('Button', 'Root', 'disabled'), undefined);
  assert.equal(prop('Chips', 'Root', 'disabled').origin, 'Ark UI');
  assert.equal(prop('Button', 'Root', 'loading').origin, 'Sambl');
  assert.equal(prop('Field', 'Root', 'error').type, 'unknown');
  assert.ok(prop('Field', 'ClearTrigger', 'children').required);
  assert.equal(prop('Field', 'ClearTrigger', 'visible').type, 'boolean');
  for (const part of ['Supporting', 'SupportingStart', 'SupportingEnd'])
    assert.match(prop('Field', part, 'children').type, /FieldSupportingChildren/);
  assert.deepEqual(Object.keys(read('Field')).sort(), [
    'ClearTrigger',
    'Control',
    'Label',
    'LabelEnd',
    'LabelRow',
    'Root',
    'Supporting',
    'SupportingEnd',
    'SupportingStart',
  ]);
  assert.ok(prop('NotificationProvider', 'toaster', 'create').type.includes('=>'));
  assert.ok(prop('NotificationProvider', 'toast', 'onStatusChange'));
  assert.ok(
    prop('Tooltip', 'Root', 'positioning').options.some(
      (p) => p.name === 'placement' && p.default === 'bottom',
    ),
  );
});
