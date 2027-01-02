import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { Cancelled, chooseProject } from '../src/choices.mjs';

const defaults = { layout: 'single', template: 'tanstack', packageManager: 'pnpm' };

function terminal() {
  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = (raw) => {
    input.isRaw = raw;
  };
  const output = new PassThrough();
  output.isTTY = true;
  let transcript = '';
  output.on('data', (chunk) => {
    transcript += chunk;
  });
  return { input, output, ci: '', text: () => transcript };
}

test('shows layout first and Enter accepts the same defaults as silent mode', async () => {
  const tty = terminal();
  const choices = chooseProject({}, tty);
  assert.equal(tty.input.isRaw, true);
  assert.match(tty.text(), /Repository layout +› Single repo \(default\)/);
  assert.doesNotMatch(tty.text(), /Framework/);
  tty.input.write('\r\r');
  assert.deepEqual(await choices, defaults);
  assert.match(tty.text(), /Framework +› TanStack Start \(default\)/);
  assert.equal(tty.input.isRaw, false);
  assert.equal(tty.input.listenerCount('keypress'), 0);
});

test('moves the selection for each question and ignores unrelated keys', async () => {
  const tty = terminal();
  const choices = chooseProject({ 'package-manager': 'npm' }, tty);
  tty.input.write('x\x1b[D\x1b[C\x1b[B\r\x1b[A\r');
  assert.deepEqual(await choices, { layout: 'monorepo', template: 'next', packageManager: 'npm' });
  assert.match(tty.text(), /› Monorepo/);
  assert.match(tty.text(), /› Next.js/);
});

test('asks for missing options only and keeps explicit choices', async () => {
  for (const [values, question, skipped] of [
    [{ layout: 'monorepo' }, /Framework/, /Repository layout/],
    [{ template: 'next' }, /Repository layout/, /Framework/],
  ]) {
    const tty = terminal();
    const choices = chooseProject(values, tty);
    tty.input.write('\r');
    assert.deepEqual(await choices, { ...defaults, ...values });
    assert.match(tty.text(), question);
    assert.doesNotMatch(tty.text(), skipped);
  }
});

test('never waits for input in CI, a pipe, silent mode or a fully specified command', async () => {
  for (const [values, env, expected] of [
    [{ silent: true }, {}, defaults],
    [{ silent: true, template: 'next' }, {}, { ...defaults, template: 'next' }],
    [{ layout: 'monorepo' }, { ci: 'true' }, { ...defaults, layout: 'monorepo' }],
    [{}, { input: { isTTY: false } }, defaults],
    [{}, { output: { isTTY: false } }, defaults],
    [{ template: 'next', layout: 'single' }, {}, { ...defaults, template: 'next' }],
  ]) {
    const tty = terminal();
    const result = await chooseProject(values, { ...tty, ...env });
    assert.deepEqual(result, expected);
    assert.equal(tty.text(), '');
  }
});

test('validates explicit flags before asking any questions', async () => {
  const tty = terminal();
  for (const args of [{ layout: 'other' }, { template: 'other' }, { 'package-manager': 'other' }]) {
    await assert.rejects(chooseProject(args, tty), /Choose --/);
  }
  assert.equal(tty.text(), '');
});

test('Ctrl+C, Escape and EOF cancel even after a selection and restore terminal state', async () => {
  for (const key of ['\x03', '\x1b', '']) {
    const tty = terminal();
    const choices = chooseProject({}, tty);
    tty.input.write('\r');
    if (key) tty.input.write(key);
    else tty.input.end();
    await assert.rejects(choices, Cancelled);
    assert.equal(tty.input.isRaw, false);
    assert.equal(tty.input.listenerCount('keypress'), 0);
  }
});
