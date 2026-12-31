import { execFileSync } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { strToU8, zipSync } from 'fflate';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { initArguments, readArguments } from '../internal/cli-options';
import { initInputs } from '../internal/init-inputs';

const cli = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
const contract = createDefaultTokenContract();
contract.components.items.button.size['900'] = {
  root: { 'min-size': { type: 'number', value: 80 } },
};
const projectJson = JSON.stringify(contract);
const overrides = JSON.stringify({
  components: { note: { variants: { density: { wide: { root: { padding: '14px' } } } } } },
});
let root: string;
let app: string;

beforeEach(async () => {
  root = await mkdtemp(join(await realpath(tmpdir()), 'sambl-init-'));
  app = join(root, 'app');
  await mkdir(app);
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function run(...args: string[]) {
  return execFileSync(process.execPath, [cli, ...args], {
    cwd: app,
    encoding: 'utf8',
    stdio: 'pipe',
  });
}

function init(...args: string[]) {
  return JSON.parse(run('init', ...args)) as {
    target: string;
    backups: string[];
    checked: boolean;
  };
}

it('materializes starter inputs and full declarations once without modifying a framework config', async () => {
  const setup = join(app, 'next.config.ts');
  await writeFile(setup, 'export default {};');
  await mkdir(join(app, 'app'));
  expect(() => init('--check')).toThrow('Stale Sambl source');
  expect(await readdir(app)).toEqual(['app', 'next.config.ts']);
  const result = init();
  expect(result).toMatchObject({
    target: join(app, 'app/sambl.d.ts'),
    platform: 'web',
    checked: false,
    backups: [],
  });
  expect(await readFile(setup, 'utf8')).toBe('export default {};');
  expect(JSON.parse(await readFile(join(app, 'sambl.contract.json'), 'utf8'))).toEqual(
    createDefaultTokenContract(),
  );
  const config = join(app, 'sambl.config.json');
  expect(JSON.parse(await readFile(config, 'utf8'))).toEqual({});
  expect(await readFile(result.target, 'utf8')).toContain('GeneratedStyleTokens');
  const mtime = (await stat(result.target)).mtimeMs;
  expect(init('--check').checked).toBe(true);
  init();
  expect((await stat(result.target)).mtimeMs).toBe(mtime);
}, 15000);

it('imports both files from an extracted project and keeps the full contract when selecting a platform', async () => {
  const input = join(root, 'contract.json');
  await writeFile(input, projectJson);
  await writeFile(join(root, 'config.json'), overrides);
  const summary = init(input, '--platform', 'android');
  expect(summary).toMatchObject({ platform: 'android', target: join(app, 'sambl.d.ts') });
  expect(await readFile(join(app, 'sambl.contract.json'), 'utf8')).toBe(projectJson);
  expect(await readFile(join(app, 'sambl.config.json'), 'utf8')).toBe(overrides);
  const declarations = await readFile(summary.target, 'utf8');
  expect(declarations).toContain('"900"');
  expect(declarations).toContain('"density"?: "wide"');
  expect(init(join(root, 'config.json'), '--check', '--platform', 'android').checked).toBe(true);
});

it('pairs overrides with the starter, protects local edits and only backs up files being replaced', async () => {
  const input = join(root, 'settings.json');
  await writeFile(input, overrides);
  const { target } = init(input);
  expect(await readFile(target, 'utf8')).toContain('"density"?: "wide"');
  const config = join(app, 'sambl.config.json');
  await writeFile(config, '{ "components": {} }');
  expect(() => init(input)).toThrow('Use --replace');
  expect(() => init(input, '--check')).toThrow('Stale Sambl source');
  expect(await readFile(config, 'utf8')).toBe('{ "components": {} }');
  const { backups } = init(input, '--replace');
  expect(backups).toHaveLength(1);
  expect(backups[0]).toMatch(/\.bak$/);
  expect(await readFile(backups[0], 'utf8')).toBe('{ "components": {} }');
  expect(await readFile(config, 'utf8')).toBe(overrides);
  expect(init(input, '--replace').backups).toEqual([]);
}, 15000);

it('round-trips a Create config ZIP, generating a pruned module alongside complete types', async () => {
  const input = join(root, 'project.json');
  const archive = join(root, 'design.zip');
  await writeFile(input, projectJson);
  run('--contract', input, '--platform', 'web', '--zip', archive, '--include-sources');
  await mkdir(join(app, 'src'));
  await writeFile(
    join(app, 'src/main.tsx'),
    "import { Button } from '@sambl/ui'; export default <Button.Root />;",
  );
  const args = [
    archive,
    '--runtime-out',
    'src/sambl-config.ts',
    '--css-out',
    'src/sambl.css',
    '--scan',
    'src',
  ];
  const summary = init(...args);
  expect(summary).toMatchObject({
    target: join(app, 'src/sambl.d.ts'),
    runtime: { components: ['Button'], recipes: ['button', 'loader'] },
  });
  expect(await readFile(summary.target, 'utf8')).toContain('"900"');
  expect(await readFile(join(app, 'src/sambl-config.ts'), 'utf8')).toContain('"css":""');
  expect(await readFile(join(app, 'src/sambl.css'), 'utf8')).toContain('.button__');
  expect(init(...args, '--check').checked).toBe(true);
  expect(await readdir(app)).toEqual(['sambl.config.json', 'sambl.contract.json', 'src']);
}, 15000);

it('extracts only the two fixed JSON entries and rejects incomplete or unrelated input before writing', async () => {
  const archive = join(root, 'source.zip');
  await writeFile(
    archive,
    zipSync({
      'source/contract.json': strToU8(projectJson),
      'source/config.json': strToU8('{}'),
      '../unwanted.ts': strToU8('throw new Error();'),
      'platforms/web/config.ts': strToU8('throw new Error();'),
    }),
  );
  init(archive);
  expect(await readdir(root)).toEqual(['app', 'source.zip']);
  expect(await readdir(app)).toEqual(['sambl.config.json', 'sambl.contract.json', 'sambl.d.ts']);
  await writeFile(archive, zipSync({ 'platforms/web/config.ts': strToU8('') }));
  await expect(initInputs(app, archive)).rejects.toThrow('Create config');
  const bad = join(root, 'bad.json');
  for (const json of [
    '{',
    '[]',
    '{"schemaVersion":2}',
    '{"recipeDefinitions":{}}',
    '{"components":{"button":{"slots":"x"}}}',
  ]) {
    await writeFile(bad, json);
    await expect(initInputs(app, bad)).rejects.toThrow('Sambl');
  }
});

it('preflights generation and refuses unrelated files and symlinks even with --replace', async () => {
  const file = join(app, 'local.ts');
  await writeFile(file, '// Keep this');
  expect(() => init('--runtime-out', file, '--components', 'Button', '--replace')).toThrow(
    'Refusing to overwrite',
  );
  expect(await readdir(app)).toEqual(['local.ts']);
  expect(() => init('--platform', 'missing')).toThrow('Unknown platform');
  expect(() => init('--runtime-out', 'ui.ts')).toThrow('No UI usage');
  expect(await readdir(app)).toEqual(['local.ts']);
  const types = join(app, 'sambl.d.ts');
  await symlink(file, types);
  expect(() => init('--replace')).toThrow('Not a regular file');
  expect(await readFile(file, 'utf8')).toBe('// Keep this');
  expect(await readdir(app)).toEqual(['local.ts', 'sambl.d.ts']);
}, 15000);

it('checks linked output directories and path conflicts before materializing inputs', async () => {
  expect(() =>
    init('--runtime-out', 'sambl.config.json/config.ts', '--components', 'Button'),
  ).toThrow('conflicts with a file');
  const outside = join(root, 'outside');
  await mkdir(outside);
  await symlink(outside, join(app, 'src'), 'dir');
  expect(() => init()).toThrow('Not a regular output directory');
  expect(await readdir(app)).toEqual(['src']);
  expect(await readdir(outside)).toEqual([]);
});

it('keeps init, runtime and archive flags unambiguous', () => {
  expect(() => initArguments(['a', 'b'])).toThrow('only one');
  expect(() => initArguments(['--replace', '--check'])).toThrow('separately');
  expect(() => initArguments(['--scan', '.'])).toThrow('--runtime-out');
  expect(() => readArguments(['--include-sources', '--out', 'dir'])).toThrow('with --zip');
});

it('traces CLI entries, reuses them for init and skips unused modules on regeneration', async () => {
  const src = join(app, 'src');
  await mkdir(src);
  await writeFile(join(src, 'main.tsx'), "import './sambl-config'; import('./view');");
  await writeFile(
    join(src, 'view.tsx'),
    "import { Button } from '@sambl/ui'; export const view = <Button.Root />;",
  );
  await writeFile(join(src, 'page.stories.tsx'), "export * from '@sambl/ui';");
  await writeFile(
    join(src, 'orphan.tsx'),
    "import { Slider } from '@sambl/ui'; export const other = <Slider.Root />;",
  );
  const args = ['--runtime-out', 'src/sambl-config.ts'];
  const entry = ['--entry', 'src/main.tsx'];
  expect(() => init(...args, '--entry', 'missing.ts')).toThrow('existing JS/TS');
  expect(() => initArguments([...args, ...entry, '--scan', 'src'])).toThrow('Choose --entry');
  expect(init(...args)).toMatchObject({ runtime: { recipes: ['button', 'loader'] } });
  expect(init(...args, ...entry, '--check').checked).toBe(true);
  expect(JSON.parse(run(...args, ...entry, '--check')).components).toEqual(['Button']);
  expect(JSON.parse(run(...args, ...entry, '--entry', 'src/orphan.tsx')).components).toEqual([
    'Button',
    'Slider',
  ]);
}, 20000);

it('follows Next routes when the standalone project has no main entry', async () => {
  const dir = join(app, 'app');
  await mkdir(dir);
  await writeFile(
    join(dir, 'page.tsx'),
    "import { Button } from '@sambl/ui'; export default () => <Button.Root />;",
  );
  await writeFile(
    join(dir, 'draft.tsx'),
    "import { Slider } from '@sambl/ui'; export const draft = <Slider.Root />;",
  );
  expect(init('--runtime-out', 'app/sambl-config.ts')).toMatchObject({
    runtime: { recipes: ['button', 'loader'] },
  });
});
