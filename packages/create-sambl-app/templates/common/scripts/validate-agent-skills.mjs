import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = dirname(dirname(fileURLToPath(import.meta.url)));
const root = existsSync(join(app, '.agents/skills')) ? app : resolve(app, '../..');
const skills = join(root, '.agents/skills');
const claude = join(root, '.claude/skills');
const names = (await readdir(skills, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

async function resources(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
    .map((entry) => join(entry.parentPath, entry.name).slice(directory.length + 1))
    .sort();
}

const files = await resources(skills);
assert.deepEqual(await resources(claude), files, 'Different skill files for Codex and Claude');
for (const path of files) {
  const content = await readFile(join(skills, path));
  assert.deepEqual(
    await readFile(join(claude, path)),
    content,
    `Skill content differs for ${path}`,
  );
}
for (const name of names) {
  const directory = join(skills, name);
  const skill = await readFile(join(directory, 'SKILL.md'), 'utf8');
  assert.match(
    skill,
    new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---\\n`),
    `Missing skill metadata for ${name}`,
  );
  assert.doesNotMatch(
    skill,
    /sambl-ui-code|lucide-react|\.sambl\/source|create-ui-primitive/u,
    `Stale API in ${name}`,
  );
  for (const [, path] of skill.matchAll(/\]\(([^)#]+)\)/g)) {
    if (!/^https?:/.test(path)) {
      assert.ok(existsSync(resolve(directory, path)), `Missing resource ${path} in ${name}`);
    }
  }
}
for (const path of ['docs/brief.md', 'docs/product.template.md', 'docs/features/README.md']) {
  assert.ok((await readFile(join(app, path), 'utf8')).length > 0, `Missing ${path}`);
}
for (const name of ['explorer', 'worker', 'qa', 'reviewer']) {
  const agent = await readFile(join(root, '.codex/agents', `${name}.toml`), 'utf8');
  assert.ok(
    agent.includes(`name = "${name}"`) && agent.includes('developer_instructions = '),
    `Invalid agent profile for ${name}`,
  );
}
console.log(`Validated ${names.length} mirrored skills, their resources, and four Codex profiles.`);
