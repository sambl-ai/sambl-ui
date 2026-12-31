import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

const inventory = JSON.parse(
  await readFile(new URL('../figma-assets.inventory.json', import.meta.url), 'utf8'),
);
const legacySources = ['raw-icons/color/sambl-mark.svg'];

const rawSvgFiles = async (mode) =>
  (await readdir(new URL(`../raw-icons/${mode}/`, import.meta.url)))
    .filter((name) => name.endsWith('.svg'))
    .map((name) => `raw-icons/${mode}/${name}`);

test('every Assets page icon and logo has a generated public export', async () => {
  assert.equal(inventory.figmaAssetsPageNodeId, '182:13');
  assert.equal(inventory.assets.filter((asset) => asset.assetGroup === 'icons').length, 31);
  assert.equal(inventory.assets.filter((asset) => asset.assetGroup === 'logos').length, 7);

  const seenNodes = new Set();
  const seenSources = new Set();
  const seenExports = new Set();
  const generated = {
    monochrome: await readFile(new URL('../src/icons/mono/index.ts', import.meta.url), 'utf8'),
    preserve: await readFile(new URL('../src/icons/color/index.ts', import.meta.url), 'utf8'),
  };

  for (const asset of inventory.assets) {
    assert.match(asset.figmaNodeId, /^\d+:\d+$/);
    assert.ok(!seenNodes.has(asset.figmaNodeId), `duplicate Figma node ${asset.figmaNodeId}`);
    assert.ok(!seenSources.has(asset.source), `duplicate SVG source ${asset.source}`);
    assert.ok(!seenExports.has(asset.exportName), `duplicate export ${asset.exportName}`);
    seenNodes.add(asset.figmaNodeId);
    seenSources.add(asset.source);
    seenExports.add(asset.exportName);

    const mode = asset.colorMode === 'preserve' ? 'color' : 'mono';
    assert.ok(asset.source.startsWith(`raw-icons/${mode}/`), asset.source);
    const source = await readFile(new URL(`../${asset.source}`, import.meta.url), 'utf8');
    assert.match(source, /^<svg\b[\s\S]*<\/svg>\s*$/);
    assert.match(generated[asset.colorMode], new RegExp(`export \\{ ${asset.exportName} \\}`));
    const componentPath = asset.source
      .replace(`raw-icons/${mode}/`, `src/icons/${mode}/`)
      .replace(/\.svg$/, '.tsx');
    const component = await readFile(new URL(`../${componentPath}`, import.meta.url), 'utf8');
    assert.match(component, new RegExp(`export const ${asset.exportName} =`));
  }

  const actualRaw = [...(await rawSvgFiles('mono')), ...(await rawSvgFiles('color'))].sort();
  const expectedRaw = [...seenSources, ...legacySources].sort();
  assert.deepEqual(actualRaw, expectedRaw);

  const publicBarrel = await readFile(new URL('../src/index.ts', import.meta.url), 'utf8');
  assert.match(publicBarrel, /export \* from '\.\/color'/);
  assert.match(publicBarrel, /export \* from '\.\/mono'/);
});
