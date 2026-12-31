import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const names = [
  'sambl-ui-code',
  'sambl-ui-interactions',
  'create-ui-primitive',
  'create-product-component',
  'independent-review',
];

async function file(path) {
  const absolute = resolve(root, path);
  assert((await stat(absolute)).isFile(), `${path} must be a file`);
  return readFile(absolute, 'utf8');
}

async function checkLinks(path, content) {
  const source = resolve(root, path);
  for (const [, target] of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/gu)) {
    if (/^[a-z]+:/iu.test(target) || target.startsWith('#')) continue;
    const absolute = resolve(dirname(source), decodeURIComponent(target.split('#')[0]));
    assert((await stat(absolute)).isFile(), `${path} has missing link ${target}`);
  }
}

for (const name of names) {
  const sharedPath = `.agents/skills/${name}/SKILL.md`;
  const shared = await file(sharedPath);
  assert.match(shared, new RegExp(`^---\\nname: ${name}\\ndescription: [^\\n]+\\n---\\n`, 'u'));
  assert.doesNotMatch(shared, /\/Users\/|gitlab\.|dumbcoding|sambl-app\/apps\/web/iu);
  await checkLinks(sharedPath, shared);

  for (const client of ['.claude', '.cursor']) {
    const pointerPath = `${client}/skills/${name}/SKILL.md`;
    const pointer = await file(pointerPath);
    assert.match(pointer, new RegExp(`^---\\nname: ${name}\\ndescription: [^\\n]+\\n---\\n`, 'u'));
    assert.match(pointer, new RegExp(`\\.agents/skills/${name}/SKILL\\.md`, 'u'));
    await checkLinks(pointerPath, pointer);
  }
}

for (const path of [
  'AGENTS.md',
  'CLAUDE.md',
  'docs/ui-skills.md',
  '.agents/skills/create-product-component/examples/backup-destination-cell.tsx',
  '.agents/skills/create-product-component/templates/selectable-cell.tsx.template',
  '.agents/skills/create-product-component/templates/selectable-cell.types.ts.template',
  '.agents/skills/create-product-component/templates/index.ts.template',
])
  await file(path);

assert.equal(await file('CLAUDE.md'), '@AGENTS.md\n');
await checkLinks('docs/ui-skills.md', await file('docs/ui-skills.md'));
console.log(
  `Validated ${names.length} Sambl UI skills, Claude and Cursor pointers and product examples.`,
);
