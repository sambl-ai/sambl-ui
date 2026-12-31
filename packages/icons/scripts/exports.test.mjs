import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const packageUrl = new URL('../package.json', import.meta.url);
const metadata = JSON.parse(await readFile(packageUrl, 'utf8'));

test('published icon subpaths have separate JavaScript and type entries', async () => {
  const entrypoints = metadata.exports;
  for (const key of ['.', './mono', './color']) {
    const entry = entrypoints[key];
    assert.ok(entry, `Missing ${key}`);
    assert.ok(entry.import.endsWith('.js'));
    assert.ok(entry.types.endsWith('.d.ts'));
    await readFile(new URL(`../${entry.import}`, import.meta.url));
    await readFile(new URL(`../${entry.types}`, import.meta.url));
  }

  const monoEntry = await readFile(new URL('../dist/mono.js', import.meta.url), 'utf8');
  const colorEntry = await readFile(new URL('../dist/color.js', import.meta.url), 'utf8');
  assert.match(monoEntry, /\.\/mono-[\w-]+\.js/);
  assert.match(colorEntry, /\.\/color-[\w-]+\.js/);
  assert.doesNotMatch(monoEntry, /\.\/color-[\w-]+\.js/);
  assert.doesNotMatch(colorEntry, /\.\/mono-[\w-]+\.js/);
});
