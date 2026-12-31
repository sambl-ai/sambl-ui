import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runUiCode, uiCodeOwner } from '@sambl/token-contract/ui-code';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = async (name) => JSON.parse(await readFile(join(root, 'public', name), 'utf8'));

test('plain and masked controls share the same public components', async () => {
  const reference = await readJson('reference.json');
  for (const key of ['masked-field', 'textarea-field', 'text-field', 'field-wrapper']) {
    assert.equal(Object.hasOwn(reference.publicApi.components, key), false);
    assert.equal(uiCodeOwner(key), 'field');
  }
  for (const component of ['input', 'inline-input']) {
    const generate = (inputs) =>
      runUiCode({ schemaVersion: 1, action: 'code', component, selection: { inputs } }, reference);
    assert.doesNotMatch(generate({}).data.code, /mask=/);
    assert.match(generate({ example: 'masked' }).data.code, /mask="AA-9999"/);
    assert.match(generate({ example: 'currency' }).data.code, /mask=\{\{ style: 'currency'/);
  }
});

test('textarea bounds match the selected mode and appear only once', async () => {
  const reference = await readJson('reference.json');
  const generate = (props, inputs = {}) =>
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'textarea',
        selection: { props, inputs },
      },
      reference,
    );
  const auto = generate({ rows: '2', maxRows: '6' }).data.code;
  assert.deepEqual(auto.match(/(?:rows|maxRows)=\{\d+\}/g), ['rows={2}', 'maxRows={6}']);
  const fixed = generate({ rows: '8' }, { example: 'fixed' }).data.code;
  assert.match(fixed, /rows=\{8\}/);
  assert.doesNotMatch(fixed, /maxRows/);
  const unbounded = generate({ autoResize: 'true' }).data.code;
  assert.match(unbounded, /<Textarea\.Root [^>]*autoResize/);
  assert.doesNotMatch(unbounded, /maxRows/);
  assert.equal(generate({ autoResize: 'false', maxRows: '3' }).ok, false);
  assert.equal(generate({ rows: '0' }).ok, false);
  assert.equal(generate({ rows: '5', maxRows: '2' }).ok, false);
  assert.equal(generate({ maxRows: '1' }, { example: 'fixed' }).ok, false);
});

test('unit placement, custom content and addon alignment are generated only where requested', async () => {
  const reference = await readJson('reference.json');
  const generate = (component, example, parts = [], partProps = {}, props = {}) =>
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component,
        selection: { inputs: { example }, parts, partProps, props },
      },
      reference,
    );
  for (const component of ['input', 'textarea', 'inline-input']) {
    for (const symbolPlacement of ['start', 'end', 'inline']) {
      const placement = { symbolPlacement };
      const result = generate(component, 'unit', [], {}, placement);
      assert.ok(result.ok, JSON.stringify(result));
      assert.match(result.data.code, /style: 'unit'/);
      assert.ok(result.data.code.includes(`symbolPlacement="${symbolPlacement}"`));
      assert.equal(generate(component, 'controlled', [], {}, placement).ok, false);
    }
  }
  for (const component of ['input', 'inline-input', 'textarea']) {
    const unitRenderProps = generate(component, 'unit-render-props').data.code;
    assert.match(unitRenderProps, /symbolPlacement === 'start' \? intlUnit : null/);
    assert.match(unitRenderProps, /symbolPlacement === 'end' \? intlUnit : null/);
    assert.match(unitRenderProps, /unitDisplay: 'short'/);
    assert.doesNotMatch(unitRenderProps, /Button|useState|setUnit/);
    const currency = generate(component, 'currency-render-props').data.code;
    assert.match(currency, /currencyDisplay: 'symbol'/);
    assert.match(currency, /symbolPlacement === 'end' \? intlUnit : null/);
    assert.match(generate(component, 'currency').data.code, /style: 'currency'/);
  }
  const ounce = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'inline-input',
      selection: { inputs: { example: 'unit-render-props', unit: 'ounce', unitDisplay: 'long' } },
    },
    reference,
  );
  assert.equal(ounce.ok, true);
  assert.match(ounce.data.code, /unit: 'ounce'/);
  assert.match(ounce.data.code, /unitDisplay: 'long'/);
  for (const unit of ['acre', 'byte', 'celsius', 'kilometer-per-hour', 'year']) {
    const result = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'textarea',
        selection: { inputs: { example: 'unit-render-props', unit } },
      },
      reference,
    );
    assert.equal(result.ok, true, unit);
    assert.match(result.data.code, new RegExp(`unit: '${unit}'`));
  }
  const eur = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'input',
      selection: {
        inputs: { example: 'currency-render-props', currency: 'EUR', currencyDisplay: 'name' },
      },
    },
    reference,
  );
  const noCurrency = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'input',
      selection: { inputs: { example: 'currency-render-props', currency: 'XXX' } },
    },
    reference,
  );
  assert.equal(noCurrency.ok, true);
  assert.equal(eur.ok, true);
  assert.match(eur.data.code, /currency: 'EUR', currencyDisplay: 'name'/);
  for (const inputs of [
    { example: 'unit-render-props', unit: '' },
    { example: 'unit-render-props', unitDisplay: '' },
    { example: 'unit-render-props', unit: 'bogus' },
    { example: 'unit-render-props', unit: 'meter-per-' },
    { example: 'unit-render-props', unit: 'liter-per-day-per-hour' },
    { example: 'unit-render-props', unitDisplay: 'bogus' },
    { example: 'controlled', unit: 'gram' },
    { example: 'currency-render-props', currency: 'bogus' },
    { example: 'currency-render-props', currencyDisplay: 'bogus' },
  ]) {
    assert.equal(
      runUiCode(
        { schemaVersion: 1, action: 'code', component: 'inline-input', selection: { inputs } },
        reference,
      ).ok,
      false,
    );
  }
  assert.match(generate('field', 'unit', ['Input.AddonEnd']).data.code, /unit: 'celsius'/);
  const align = { AddonStart: { alignSelf: 'center' }, AddonEnd: { alignSelf: 'flex-end' } };
  const result = generate('textarea', 'fixed', ['AddonStart', 'AddonEnd'], align);
  assert.match(result.data.code, /<Textarea\.AddonStart alignSelf="center">/);
  assert.match(result.data.code, /<Textarea\.AddonEnd alignSelf="flex-end">/);
  assert.equal(generate('textarea', 'fixed', [], align).ok, false);
});
