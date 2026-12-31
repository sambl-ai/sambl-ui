import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultTokenContract } from '@sambl/token-contract';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { isProjectInput, resolveProject } from '../internal/project';
import { isProjectFile } from '../internal/project-discovery';

const cli = fileURLToPath(new URL('../../dist/cli.js', import.meta.url));
const contract = createDefaultTokenContract();
contract.components.items.button.size['900'] = {
  root: { 'min-size': { type: 'number', value: 80 } },
};
const json = JSON.stringify(contract);
const config = JSON.stringify({
  components: {
    'sample-note': {
      variants: {
        density: { wide: { root: { padding: '14px' } }, narrow: { root: { padding: '3px' } } },
      },
    },
  },
});
let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(await realpath(tmpdir()), 'sambl-project-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function run(...args: string[]) {
  return JSON.parse(
    execFileSync(process.execPath, [cli, ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: 'pipe',
    }),
  );
}

it('recognizes an unambiguous custom contract and config by shape and ignores unrelated samples and output', async () => {
  const ignored = [join(root, 'assets-generated')];
  for (const folder of [
    'node_modules',
    'dist',
    'build',
    'coverage',
    '.hidden',
    '__tests__',
    'examples',
    'assets-generated',
    'package',
  ]) {
    const directory = join(root, folder);
    await mkdir(directory);
    if (folder === 'package') await writeFile(join(directory, 'package.json'), '{}');
    await writeFile(join(directory, 'ignored.json'), json);
  }
  await mkdir(join(root, 'app'));
  await writeFile(join(root, 'app/custom.json'), json);
  await writeFile(join(root, 'app/config.json'), '{"unrelated":true}');
  await writeFile(join(root, 'overrides.json'), config);
  await writeFile(join(root, 'project.json'), '{// unrelated JSONC\n}');
  const paths = await resolveProject(root, { ignored });
  expect(paths.inputs).toEqual([join(root, 'app/custom.json'), join(root, 'overrides.json')]);
  expect(paths.typesOut).toBe(join(root, 'app/sambl.d.ts'));
  expect(isProjectInput(root, join(root, 'app/another.json'))).toBe(true);
  expect(isProjectInput(root, join(root, 'examples/copy.json'))).toBe(false);
  expect(isProjectFile(root, join(root, 'examples/app.tsx'))).toBe(true);
  expect(isProjectInput(root, join(root, 'assets-generated/copy.json'), ignored)).toBe(false);
  expect(isProjectInput(root, join(root, 'app/sambl.d.ts'))).toBe(false);
  expect(isProjectInput(root, join(root, '../other.json'))).toBe(false);
});

it('resolves ambiguity only with named conventions or explicit options', async () => {
  await writeFile(join(root, 'a.json'), json);
  await writeFile(join(root, 'b.json'), json);
  await expect(resolveProject(root)).rejects.toThrow('Multiple Sambl contract files');
  await writeFile(join(root, 'sambl.contract.json'), json);
  await writeFile(join(root, 'sambl.config.json'), config);
  expect((await resolveProject(root)).inputs).toEqual([
    join(root, 'sambl.contract.json'),
    join(root, 'sambl.config.json'),
  ]);
  const explicit = await resolveProject(root, { contract: 'b.json', config: {}, typesOut: false });
  expect(explicit.inputs).toEqual([join(root, 'b.json')]);
  expect(explicit.typesOut).toBeUndefined();
  await expect(resolveProject(root, { typesOut: 'source.ts' })).rejects.toThrow('.d.ts');
});

it('generates full project declarations without scanning application files and checks drift safely', async () => {
  await mkdir(join(root, 'src'));
  await mkdir(join(root, 'source'));
  const input = join(root, 'source/contract.json');
  const override = join(root, 'source/config.json');
  const target = join(root, 'src/sambl.d.ts');
  await writeFile(input, json);
  await writeFile(override, config);
  await writeFile(join(root, 'src/main.tsx'), 'not valid TSX!');
  expect(() => run('typegen', '--check')).toThrow('Stale');
  expect(await readdir(join(root, 'src'))).toEqual(['main.tsx']);
  expect(run('typegen')).toEqual({
    contract: input,
    config: override,
    target,
    platform: 'web',
    checked: false,
  });
  const initial = await readFile(target, 'utf8');
  expect(initial).toContain('reference types="@sambl/ui-config/vite/client"');
  expect(initial).toContain('GeneratedStyleTokens');
  expect(initial).toContain('"900"');
  expect(initial).toContain('"density"?: "narrow" | "wide"');
  const mtime = (await stat(target)).mtimeMs;
  expect(run('typegen', '--check').checked).toBe(true);
  run('typegen');
  expect((await stat(target)).mtimeMs).toBe(mtime);
  await writeFile(override, '{}');
  expect(() => run('typegen', '--check')).toThrow('Stale');
  expect(await readFile(target, 'utf8')).toBe(initial);
  run('typegen');
  expect(await readFile(target, 'utf8')).not.toContain('sample-note');
  await writeFile(target, '// my types');
  expect(() => run('typegen')).toThrow('Refusing to overwrite');
  expect(await readFile(target, 'utf8')).toBe('// my types');
}, 30000);

it('supports starter defaults, override flags, inline config and custom platform names in the CLI', async () => {
  expect(run('typegen')).toEqual({
    target: join(root, 'sambl.d.ts'),
    platform: 'web',
    checked: false,
  });
  const project = json.replaceAll('"web"', '"browser"');
  await writeFile(join(root, 'brand.json'), project);
  expect(run('typegen').platform).toBe('apple');
  const target = join(root, 'generated/full.d.ts');
  expect(
    run(
      'typegen',
      '--contract',
      'brand.json',
      '--platform',
      'browser',
      '--config',
      config,
      '--out',
      target,
    ),
  ).toMatchObject({ target, platform: 'browser' });
  expect(await readFile(target, 'utf8')).toContain('sample-note');
  expect(() => run('typegen', '--platform', 'unknown')).toThrow('Unknown platform mode');
  expect(() => run('typegen', '--out', 'settings.json')).toThrow('.d.ts');
  run('--components', 'Button', '--runtime-out', 'ui.ts');
  const source = await readFile(join(root, 'ui.ts'), 'utf8');
  expect(source).toContain('"mode":"apple"');
  expect(source).toContain('"900"');
}, 30000);
