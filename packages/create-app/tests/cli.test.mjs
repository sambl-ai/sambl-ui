import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scaffold } from '../src/scaffold.mjs';

const cli = fileURLToPath(new URL('../bin/create-app.mjs', import.meta.url));
async function fixture(context) {
  const root = await mkdtemp(join(tmpdir(), 'sambl-cli-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  function run(...args) {
    return spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
  }
  return { root, run };
}

test('reports the installed CLI version and supported choices without creating a project', async (context) => {
  const { root, run } = await fixture(context);
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const version = run('--version');
  assert.equal(version.status, 0, version.stderr);
  assert.equal(version.stdout.trim(), manifest.version);
  assert.equal(manifest.name, '@sambl/create-app');
  const help = run('--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--template <tanstack\|next>/);
  assert.match(help.stdout, /--layout <single\|monorepo>/);
  assert.match(help.stdout, /--no-install/);
  assert.match(help.stdout, /--silent/);
  assert.match(help.stdout, /--packs/);
  assert.match(help.stdout, /--package-manager/);
  assert.match(help.stdout, /default my-sambl-app/);
  assert.match(help.stdout, /pnpm dlx @sambl\/create-app@latest/);
  assert.equal(run('-h').stdout, help.stdout);
  assert.equal(run('-v').stdout, version.stdout);
  assert.match(help.stdout, /pnpm create @sambl\/app/);
  assert.deepEqual(await readdir(root), []);
});

test('rejects invalid CLI arguments before copying any files', async (context) => {
  const { root, run } = await fixture(context);
  for (const [args, message] of [
    [['one', 'two'], /Provide one project directory/],
    [['one', '--template', 'other'], /Choose --template/],
    [['one', '--layout', 'other'], /Choose --layout/],
    [['one', '--package-manager', 'other'], /Choose --package-manager/],
    [['one', '--packs='], /Provide a directory for --packs/],
    [['one', '--unknown'], /Unknown option/],
    [['one', '--silent', '--layout', 'other'], /Choose --layout/],
    [['.'], /Choose a new project directory/],
  ]) {
    const result = run(...args, '--no-install');
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
  assert.deepEqual(await readdir(root), []);
});

test('scaffolds the default app without a network install and reports the next steps', async (context) => {
  const { root, run } = await fixture(context);
  const prepare = fileURLToPath(new URL('../scripts/prepare-templates.mjs', import.meta.url));
  const packed = spawnSync(process.execPath, [prepare], { encoding: 'utf8' });
  assert.equal(packed.status, 0, packed.stderr);
  const result = run('--no-install');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Created single tanstack/);
  assert.match(result.stdout, /pnpm install, then pnpm dev/);
  const path = join(root, 'my-sambl-app', 'package.json');
  const app = JSON.parse(await readFile(path, 'utf8'));
  assert.equal(app.name, 'my-sambl-app');
  assert.ok(app.dependencies['@tanstack/react-start']);

  const silent = run(
    'direct',
    '--silent',
    '--no-install',
    '--layout',
    'monorepo',
    '--template',
    'next',
  );
  assert.equal(silent.status, 0, silent.stderr);
  assert.match(silent.stdout, /Created monorepo next/);
  assert.doesNotMatch(silent.stdout, /Repository layout|Framework/);
  const next = JSON.parse(await readFile(join(root, 'direct/apps/web/package.json'), 'utf8'));
  assert.ok(next.dependencies.next);
});

test('requires a complete unambiguous manifest before installing local packages', async (context) => {
  const { root } = await fixture(context);
  const template = { packageManager: 'pnpm@10.28.2', dependencies: { '@sambl/ui': '0.1.0' } };
  const archive = { name: '@sambl/ui', version: '0.1.0', file: 'sambl-ui-0.1.0.tgz' };
  const target = join(root, 'missing-pack');
  await writeFile(join(root, 'package.json'), JSON.stringify(template));
  for (const [manifest, message] of [
    [{}, /Invalid release manifest/],
    [[{ ...archive, file: '../sambl-ui-0.1.0.tgz' }], /Invalid release manifest/],
    [[archive, archive], /Duplicate release package @sambl\/ui/],
    [[{ ...archive, version: '0.2.0' }], /Missing release archive for @sambl\/ui@0.1.0/],
  ]) {
    await writeFile(join(root, 'manifest.json'), JSON.stringify(manifest));
    await assert.rejects(
      scaffold({
        template: 'next',
        source: root,
        target,
        files: [{ file: 'package.json', path: 'package.json' }],
        packs: root,
      }),
      message,
    );
  }
  await assert.rejects(readFile(join(target, 'package.json')), { code: 'ENOENT' });
});

test('rejects incomplete or ambiguous template manifests before writing the app', async (context) => {
  const { root } = await fixture(context);
  const file = { file: 'package.json', path: 'package.json' };
  const target = join(root, 'bad-template');
  await writeFile(join(root, 'package.json'), '{}');
  for (const [files, message] of [
    [[], /Empty template manifest/],
    [[file, file], /Duplicate template file/],
    [[{ ...file, path: 'README.md' }], /Template is missing package.json/],
    [[{ ...file, file: '../package.json' }], /Invalid template file path/],
  ]) {
    await assert.rejects(scaffold({ template: 'next', source: root, target, files }), message);
  }
  assert.deepEqual(await readdir(root), ['package.json']);
});
