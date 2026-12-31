import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
export function checkArguments({ run, bin, artifact, contractFile, consumer }) {
  checkChips({ run, bin, consumer, contractFile });
  for (const value of ['true', 'false']) {
    for (const source of [
      ['--reference', artifact],
      ['--contract', contractFile],
    ]) {
      const conflict = spawnSync(
        'node',
        [
          bin,
          'code',
          'field',
          ...source,
          '--input',
          'example=validation',
          '--prop',
          `error=${value}`,
          '--json',
        ],
        { cwd: consumer, encoding: 'utf8' },
      );
      assert.equal(conflict.status, 1);
      assert.match(JSON.parse(conflict.stdout).diagnostics[0].message, /owns error/);
      const args = ['code', 'inline-input', ...source, '--prop', `aria-invalid=${value}`, '--json'];
      const result = JSON.parse(run('node', [bin, ...args], consumer));
      assert.ok(
        result.data.code.includes(
          `<InlineInput.Root aria-invalid${value === 'true' ? ' ' : '={false}'}`,
        ),
      );
    }
  }
  for (const options of [
    ['field', '--input', 'example=phone', '--input', 'example=search'],
    ['chips', '--set', 'intent=brand', '--set', 'intent=neutral'],
    ['button', '--prop', 'loading=false', '--prop', 'loading=true'],
    ['button', '--size', '400', '--size', '700'],
    ['input', '--section', 'items', '--section', 'shared'],
    ['inline-input', '--prop', 'aria-invalid=true', '--prop', 'aria-invalid=false'],
    ['inline-input', '--prop', 'aria-invalid'],
    ['inline-input', '--prop', 'aria-unknown=true'],
    ['button', '--size'],
  ]) {
    const result = spawnSync('node', [bin, 'code', ...options, '--json'], {
      cwd: consumer,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    const failure = JSON.parse(result.stdout);
    assert.equal(failure.ok, false);
    assert.equal(
      failure.diagnostics[0].code,
      options.includes('aria-unknown=true') ? 'INVALID_SELECTION' : 'INVALID_ARGUMENT',
    );
  }
  const valid = JSON.parse(
    run(
      'node',
      [
        bin,
        'code',
        'chips',
        '--set',
        'intent=neutral',
        '--set',
        'intent=neutral',
        '--part-prop',
        'Item.intent=brand',
        '--part-prop',
        'Item.disabled=true',
        '--json',
      ],
      consumer,
    ),
  );
  assert.match(valid.data.code, /Item disabled value="design" intent="brand"/);
}

function checkChips({ run, bin, consumer, contractFile }) {
  const source = JSON.parse(readFileSync(contractFile, 'utf8'));
  const input = join(consumer, 'chips-contract.json');
  const file = join(consumer, 'chips-model.json');
  const { chip, chips } = source.components.items;
  const invoke = (...args) => JSON.parse(run('node', [bin, ...args, '--json'], consumer));
  source.components.shared.chips = {
    layers: { root: {} },
    size: { compact: {}, large: {} },
  };
  source.components.shared.input.size['400'].root.gap = { type: 'number', value: 91 };
  chip.dimensions.variant = ['minimal', 'standard'];
  chip.dimensionOrder.push('variant');
  chip.states['variant=minimal|interaction=disabled'] = {
    root: { gap: { type: 'number', value: 8 } },
  };
  chips.dimensions = { intent: ['brand'] };
  chips.dimensionOrder = ['intent'];
  writeFileSync(input, JSON.stringify(source));
  run('node', [bin, 'export', '--out', file, '--contract', input], consumer);
  const snapshot = JSON.parse(readFileSync(file, 'utf8'));
  for (const entry of snapshot.components)
    assert.ok(Object.values(entry.stateGroups).every((values) => values.length > 0));
  for (const flags of [
    ['--contract', input],
    ['--reference', file],
  ]) {
    const shared = invoke('show', 'chips', '--section', 'shared', ...flags).data;
    assert.deepEqual(shared.stateSelectors, []);
    assert.equal(shared.publicProps?.intent, undefined);
    assert.equal(shared.dimensionValues.intent, undefined);
    assert.equal(shared.partProps?.Item?.intent, undefined);
    assert.deepEqual(shared.sizes, ['compact', 'large']);
    const common = invoke('code', 'input', '--section', 'shared', '--size', '400', ...flags);
    assert.deepEqual(
      common.data,
      invoke('code', 'input', '--section', 'items', '--size', '400', ...flags).data,
    );
    assert.equal(common.diagnostics[0].code, 'PUBLIC_ITEM_RECIPE');
    const invalid = spawnSync(
      'node',
      [bin, 'code', 'chips', '--section', 'shared', '--size', 'compact', ...flags, '--json'],
      { cwd: consumer, encoding: 'utf8' },
    );
    assert.equal(invalid.status, 1);
    assert.equal(JSON.parse(invalid.stdout).diagnostics[0].code, 'INVALID_SELECTION');
    const group = invoke('show', 'chips', ...flags).data;
    assert.equal(group.publicProps?.intent, undefined);
    assert.deepEqual(group.dimensionValues.intent, ['brand']);
    assert.deepEqual(group.partProps.Item.intent.values, ['brand', 'neutral']);
    assert.ok(
      !group.stateSelectors.some(
        (key) => key.includes('minimal') || key.includes('intent=neutral'),
      ),
    );
    const code = invoke(
      'code',
      'chips',
      '--set',
      'intent=brand',
      '--part-prop',
      'Item.intent=neutral',
      ...flags,
    ).data.code;
    assert.match(code, /<Chips\.Root[^>]*intent="brand"/);
    assert.match(code, /<Chips\.Item [^>]*intent="neutral"/);
    assert.match(
      invoke('code', 'chips', '--input', 'example=background', ...flags).data.code,
      /backgroundColor="colors.background.absinthe-high"/,
    );
    for (const override of [
      ['--prop', 'intent=brand'],
      ['--section', 'shared', '--prop', 'intent=brand'],
      ['--section', 'shared', '--set', 'intent=brand'],
      ['--set', 'intent=group'],
      ['--part-prop', 'Item.intent=group'],
      ['--prop', 'layout=grid'],
    ]) {
      const bad = spawnSync('node', [bin, 'code', 'chips', ...override, ...flags, '--json'], {
        cwd: consumer,
        encoding: 'utf8',
      });
      assert.equal(bad.status, 1);
      assert.equal(JSON.parse(bad.stdout).diagnostics[0].code, 'INVALID_SELECTION');
    }
  }

  chips.dimensions.intent.push('group');
  snapshot.components
    .find((row) => row.section === 'items' && row.name === 'chips')
    .dimensionValues.intent.push('group');
  writeFileSync(input, JSON.stringify(source));
  writeFileSync(file, JSON.stringify(snapshot));
  for (const flags of [
    ['--contract', input],
    ['--reference', file],
  ]) {
    const result = spawnSync('node', [bin, 'show', 'chips', ...flags, '--json'], {
      cwd: consumer,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    const error = JSON.parse(result.stdout).diagnostics[0];
    assert.equal(error.code, 'INVALID_CONTRACT');
    assert.match(error.message, /brand or neutral/);
  }
}
