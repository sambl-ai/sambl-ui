import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { initArguments } from '../internal/cli-options';
import { prepareInit } from '../internal/init';

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

it('preflights all starter outputs before writing and accepts an unchanged check', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sambl-init-source-'));
  directories.push(root);
  const prepared = await prepareInit(root, initArguments([]));
  expect(await readdir(root)).toEqual([]);
  expect(prepared.summary).toMatchObject({ checked: false, platform: 'web', backups: [] });
  await prepared.write();
  expect(JSON.parse(await readFile(join(root, 'sambl.config.json'), 'utf8'))).toEqual({});
  expect(await readFile(prepared.summary.target, 'utf8')).toContain('GeneratedStyleTokens');
  const checked = await prepareInit(root, initArguments(['--check']));
  expect(checked.summary.checked).toBe(true);
  await checked.write();
});

it('refuses to overwrite edited project JSON during preflight', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sambl-init-source-'));
  directories.push(root);
  const prepared = await prepareInit(root, initArguments([]));
  await prepared.write();
  const config = join(root, 'sambl.config.json');
  const input = join(root, 'settings.json');
  await writeFile(
    input,
    JSON.stringify({ components: { note: { variants: { density: { wide: {} } } } } }),
  );
  await expect(prepareInit(root, initArguments([input]))).rejects.toThrow('Use --replace');
  expect(JSON.parse(await readFile(config, 'utf8'))).toEqual({});
});
