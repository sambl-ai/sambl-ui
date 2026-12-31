import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const files = await readdir(new URL('../dist/', import.meta.url));
const chunk = files.find((name) => /^generate-icons-[\da-f]+\.js$/.test(name));
assert.ok(chunk, 'Build the icons generator before checking its bundle');
const bundle = await readFile(new URL(`../dist/${chunk}`, import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const notices = await readFile(new URL('../THIRD_PARTY_NOTICES.md', import.meta.url), 'utf8');

const bundled = new Map(
  [...bundle.matchAll(/node_modules\/\.pnpm\/([^/]+)\/node_modules\/([^/]+)\//g)].map(
    ([, version, name]) => [name, version],
  ),
);
const expected = new Map([
  ['svgo', 'svgo@4.1.0'],
  ['boolbase', 'boolbase@2.0.0'],
  ['css-what', 'css-what@8.1.0'],
  ['domelementtype', 'domelementtype@3.0.0'],
  ['domhandler', 'domhandler@6.0.1'],
  ['domutils', 'domutils@4.1.2'],
  ['entities', 'entities@9.0.0'],
  ['dom-serializer', 'dom-serializer@3.2.0'],
  ['css-select', 'css-select@7.0.0'],
  ['nth-check', 'nth-check@3.0.1'],
]);
assert.deepEqual(bundled, expected, 'Review bundled optimizer dependencies and update notices');
for (const [name, identifier] of expected) {
  assert.match(notices, new RegExp(`^## ${name} ${identifier.slice(name.length + 1)}$`, 'm'));
}
assert.match(notices, /^## sax 1\.6\.1$/m);
assert.equal(manifest.dependencies.svgo, undefined, 'The published package must not fetch SVGO');
assert.equal(manifest.dependencies['css-select'], undefined);
assert.equal(manifest.dependencies['css-what'], undefined);
assert.equal(manifest.dependencies.domutils, undefined);
assert.equal(manifest.dependencies['css-tree'], '3.1.0');
assert.equal(manifest.dependencies.csso, '5.0.5');
assert.doesNotMatch(bundle, /\.\/dist\/svgo\.browser|svgo\.browser\.js/);
console.log(`Checked ${join(root.pathname, 'dist', chunk)} and bundled license notices`);
