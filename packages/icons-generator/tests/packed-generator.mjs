import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const { values } = parseArgs({ options: { packs: { type: 'string' } } });
assert(
  values.packs === undefined || isAbsolute(values.packs),
  '--packs must be an absolute directory',
);
const temporary = await mkdtemp(join(tmpdir(), 'sambl-icons-pack-'));
const run = (command, args, cwd = temporary) =>
  execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

try {
  const version = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version;
  const archive = join(values.packs ?? temporary, `sambl-icons-generator-${version}.tgz`);
  if (values.packs) await access(archive);
  else run('pnpm', ['pack', '--pack-destination', temporary], root);
  await writeFile(join(temporary, 'package.json'), '{"private":true,"type":"module"}\n');
  run('pnpm', ['add', archive, '--ignore-scripts']);
  const installed = join(temporary, 'node_modules', '@sambl', 'icons-generator');
  const manifest = JSON.parse(await readFile(join(installed, 'package.json'), 'utf8'));
  assert.equal(manifest.dependencies.svgo, undefined);
  assert.match(
    await readFile(join(installed, 'THIRD_PARTY_NOTICES.md'), 'utf8'),
    /## svgo 4\.1\.0/,
  );
  const audit = JSON.parse(run('pnpm', ['audit', '--json']));
  assert.deepEqual(audit.metadata.vulnerabilities, {
    info: 0,
    low: 0,
    moderate: 0,
    high: 0,
    critical: 0,
  });
  const input = join(temporary, 'raw');
  const output = join(temporary, 'icons');
  await mkdir(input);
  await writeFile(
    join(input, 'shield.svg'),
    '<svg viewBox="0 0 24 24"><path fill="red" d="M1 1h8v8z"/></svg>',
  );
  run('pnpm', ['exec', 'sambl-icons', '--input', input, '--output', output]);
  assert.match(await readFile(join(output, 'shield.tsx'), 'utf8'), /currentColor/);
  console.log('Packed icons generator installs and runs with a clean audit');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
