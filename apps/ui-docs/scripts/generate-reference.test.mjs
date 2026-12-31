import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import {
  compositionExamples,
  runUiCode,
  supportsExampleParts,
  uiCodeOwner,
  uiPartCombinations,
} from '@sambl/token-contract/ui-code';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = async (name) => JSON.parse(await readFile(join(root, 'public', name), 'utf8'));

test('generated reference covers every contract component and public compound API', async () => {
  const [reference, contract] = await Promise.all([
    readJson('reference.json'),
    createDefaultTokenContract(),
  ]);
  assert.equal(reference.kind, 'sambl-ui-code-reference');
  const keys = new Set(reference.components.map(({ name, section }) => `${section}:${name}`));
  for (const name of Object.keys(contract.components.items)) {
    assert.ok(
      [...keys].some((key) => key.endsWith(`:${uiCodeOwner(name)}`)),
      name,
    );
    if (name !== uiCodeOwner(name)) {
      assert.ok(!Object.hasOwn(reference.publicApi.components, name));
      const linked = reference.components.find(
        (item) => item.name === name && item.section === 'items',
      );
      if (linked?.usedBy.length)
        assert.ok(
          linked.usedBy.some(({ component }) => uiCodeOwner(component) === uiCodeOwner(name)),
        );
    }
  }
  for (const name of Object.keys(contract.components.shared ?? {}))
    assert.ok(keys.has(`shared:${name}`));
  for (const name of Object.keys(reference.publicApi.components)) {
    assert.ok(
      [...keys].some((key) => key.endsWith(`:${name}`)),
      `missing ${name}`,
    );
  }
  for (const name of ['chip', 'password-field', 'phone-field', 'search-field'])
    assert.ok(keys.has(`items:${name}`));
  for (const name of ['segment', 'cell-addon']) {
    const linked = reference.components.find((item) => item.name === name);
    assert.ok(linked?.usedBy.some(({ component }) => component === uiCodeOwner(name)));
    assert.ok(!Object.hasOwn(reference.publicApi.components, name));
  }
  assert.ok(keys.has('library:board'));
  assert.ok(keys.has('items:tappable'));
  const modules = new Set(
    (await readdir(join(root, 'src/generated'))).filter((name) => name.endsWith('.tsx')),
  );
  const publicEntries = reference.components.filter((component) =>
    Object.hasOwn(reference.publicApi.components, component.name),
  );
  for (const component of publicEntries) {
    assert.ok(modules.has(`${component.section}-${component.name}.tsx`));
  }
  assert.equal(new Set(publicEntries.map((component) => component.name)).size, 49);
  const markdown = publicEntries.find((component) => component.name === 'markdown');
  const expected =
    publicEntries.length +
    publicEntries
      .filter(({ name }) => name !== 'field')
      .flatMap(({ name }) => uiPartCombinations(name, reference.publicApi.components[name].parts))
      .length +
    publicEntries
      .filter(({ name }) => name !== 'field' && supportsExampleParts(name))
      .reduce(
        (sum, { name }) =>
          sum +
          (compositionExamples[name]?.filter(
            (example) => !['unit-render-props', 'currency-render-props'].includes(example),
          ).length ?? 0) *
            uiPartCombinations(name, reference.publicApi.components[name].parts).length,
        0,
      ) +
    (markdown?.dimensionValues.tag?.length ?? 0) +
    1 +
    publicEntries.flatMap(({ name }) => compositionExamples[name] ?? []).length;
  assert.equal(modules.size, expected);
  assert.match(
    await readFile(join(root, 'src/generated/items-button.tsx'), 'utf8'),
    /\.Root[^>]*\.\.\.rootProps/,
  );
  assert.match(
    await readFile(join(root, 'src/generated/items-input-addonend+addonstart.tsx'), 'utf8'),
    /Input\.AddonStart/,
  );
  for (const name of ['input', 'inline-input', 'textarea']) {
    const unit = await readFile(
      join(root, `src/generated/items-${name}-unit-render-props.tsx`),
      'utf8',
    );
    const currency = await readFile(
      join(root, `src/generated/items-${name}-currency-render-props.tsx`),
      'utf8',
    );
    assert.match(unit, /unitOptions\?\.unit/);
    assert.match(currency, /currencyOptions\?\.currency/);
  }
  assert.match(
    await readFile(join(root, 'src/generated/library-shape-vector.tsx'), 'utf8'),
    /\.\.\.partProps\.Vector/,
  );
});

test('Field password code and preview keep the action disabled and use size tokens', async () => {
  const reference = await readJson('reference.json');
  const result = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'field',
      selection: { inputs: { example: 'password' }, props: { disabled: 'true' } },
    },
    reference,
  );
  assert.equal(result.ok, true);
  const code = result.data.code;
  assert.match(code, /<Field\.Root disabled>/);
  assert.match(code, /<Button\.Root disabled\n/);
  assert.match(code, /<Button\.Icon viewBox="0 0 24 24"/);
  assert.match(code, /size="200"/);
  assert.match(code, /variant="secondary"/);
  assert.match(code, /<Field\.Control>\s*<Input\.Root type=\{visible/);
  assert.match(code, /<Field\.ClearTrigger asChild>/);
  assert.match(code, /import \{ CloseIcon \} from '@sambl\/icons'/);
  assert.match(code, /<Button\.Icon><CloseIcon aria-hidden="true" \/><\/Button\.Icon>/);
  assert.doesNotMatch(code, /<Button\.Root[^>]*disabled[^>]*disabled/);
  const preview = await readFile(join(root, 'src/generated/library-field-password.tsx'), 'utf8');
  assert.match(
    preview,
    /<Button\.Root disabled=\{rootProps\.disabled === true \|\| rootProps\.readOnly === true\}/,
  );
  assert.match(preview, /size=\{rootProps\.size === "400" \? "100"/);
  const enabled = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'field',
      selection: { inputs: { example: 'password' }, props: { disabled: 'false' } },
    },
    reference,
  );
  assert.equal(enabled.ok, true);
  assert.match(enabled.data.code, /<Field\.Root disabled=\{false\}>/);
  assert.doesNotMatch(enabled.data.code, /<Button\.Root disabled/);
});

test('Field owns the label and support, with only namespaced optional controls', async () => {
  const reference = await readJson('reference.json');
  const generate = (selection) =>
    runUiCode({ schemaVersion: 1, action: 'code', component: 'field', selection }, reference);
  const compact = generate({ size: '400', parts: ['ClearTrigger'] });
  assert.match(
    compact.data.code,
    /<Field\.ClearTrigger asChild>\s*<Button\.Root size="200" variant="secondary" intent="neutral"/,
  );
  const preset = generate({
    props: { error: 'true' },
    parts: [
      'LabelEnd',
      'SupportingStart',
      'SupportingEnd',
      'Input.AddonStart',
      'Input.AddonEnd',
      'ClearTrigger',
    ],
  });
  assert.equal(preset.ok, true);
  assert.match(
    generate({ props: { error: 'true' } }).data.code,
    /<Field\.SupportingStart>Check this value\./,
  );
  assert.match(preset.data.code, /<Field\.Root error>/);
  assert.match(preset.data.code, /<Field\.LabelRow>[\s\S]*<Field\.LabelEnd>/);
  assert.match(
    preset.data.code,
    /<Input\.AddonStart>[\s\S]*<Input\.AddonEnd>[\s\S]*<Field\.ClearTrigger/,
  );
  assert.match(preset.data.code, /<Field\.SupportingStart>[\s\S]*<CharacterCount \/>/);
  assert.doesNotMatch(preset.data.code, /Field\.(?:Input|HelperText|ErrorText|Addon)/);
  const phone = generate({ inputs: { example: 'phone' }, props: { required: 'true' } });
  assert.match(phone.data.code, /<Field\.Root required>/);
  assert.match(phone.data.code, /type="tel"[^>]+mask="\+9 999 999 99 99"/);
  assert.doesNotMatch(phone.data.code, /RequiredIndicator/);
  const notes = generate({ inputs: { example: 'textarea' } });
  assert.match(notes.data.code, /<Textarea\.Root [^>]*rows=\{1\} maxRows=\{5\}/);
  assert.doesNotMatch(notes.data.code, /Field\.ClearTrigger|Input\.Addon/);
  const search = generate({ inputs: { example: 'search', label: 'false', loading: 'true' } });
  assert.equal(search.ok, true);
  assert.doesNotMatch(search.data.code, /Field\.Label/);
  assert.match(
    search.data.code,
    /<Input\.Root aria-label="Find a project" loading type="search"[\s\S]*<Input\.AddonStart>[\s\S]*<Field\.ClearTrigger/,
  );
  for (const selection of [
    { parts: ['LabelEnd'], inputs: { label: 'false' } },
    { parts: ['Input.AddonStart'], inputs: { example: 'search' } },
    { parts: ['Input.AddonEnd'], inputs: { example: 'textarea' } },
    { parts: ['ClearTrigger'], inputs: { example: 'textarea' } },
    { parts: ['AddonStart'] },
    { inputs: { loading: 'true' } },
    { inputs: { label: 'unchecked' } },
    { inputs: { example: 'validation' }, props: { error: 'true' } },
  ])
    assert.equal(generate(selection).ok, false, JSON.stringify(selection));
});
test('Toast has an optional icon, a required message and no action UI', async () => {
  const reference = await readJson('reference.json');
  const code = (parts) =>
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'toast',
        selection: { parts },
      },
      reference,
    );
  assert.deepEqual(reference.publicApi.components.toast.parts, ['Root', 'Label', 'Icon']);
  const plain = code([]).data.code;
  assert.match(plain, /<Toast\.Label>\{item.title\}<\/Toast\.Label>/);
  assert.doesNotMatch(plain, /Toast\.Icon|RichIcon|@sambl\/icons/);
  assert.match(code(['Icon']).data.code, /<Toast\.Icon>/);
  for (const part of ['Title', 'Description', 'ActionTrigger', 'CloseTrigger', 'Compensation']) {
    assert.equal(code([part]).diagnostics[0].code, 'INVALID_SELECTION');
  }
});

test('controlled text examples bind the editable element and emit executable state', async () => {
  const reference = await readJson('reference.json');
  for (const component of ['input', 'inline-input', 'textarea', 'field']) {
    const result = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component,
        selection: { inputs: { example: 'controlled' } },
      },
      reference,
    );
    assert.equal(result.ok, true, component);
    const { code } = result.data;
    assert.match(code, /const \[value, setValue\] = useState/);
    assert.match(
      code,
      /<(?:Input\.Root|InlineInput\.Root|Textarea\.Root) [^>]*value=\{value\} onChange=/,
    );
    assert.doesNotMatch(code, /defaultValue=/);
  }
  const validation = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'field',
      selection: { inputs: { example: 'validation' } },
    },
    reference,
  );
  assert.match(
    validation.data.code,
    /<Field\.SupportingStart>\{\(\{ error \}\) => .*error\.message/,
  );
});

test('CharacterCount accepts independent numeric overrides and validation without a Root part', async () => {
  const reference = await readJson('reference.json');
  const generate = (props) =>
    runUiCode(
      { schemaVersion: 1, action: 'code', component: 'character-count', selection: { props } },
      reference,
    );
  assert.match(
    generate({ count: '12', total: '50', error: 'true' }).data.code,
    /<CharacterCount count=\{12\} total=\{50\} error \/>/,
  );
  assert.match(generate({ total: '0' }).data.code, /<CharacterCount total=\{0\} count=\{0\} \/>/);
  assert.equal(generate({ count: '-1' }).ok, false);
});
