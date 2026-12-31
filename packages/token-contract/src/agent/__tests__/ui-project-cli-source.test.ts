import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import { runProjectCli } from '../ui-project-cli';

const directories: string[] = [];
const initialExitCode = process.exitCode;

afterEach(async () => {
  vi.restoreAllMocks();
  process.exitCode = initialExitCode;
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

async function run(args: string[]) {
  const chunks: string[] = [];
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
    chunks.push(String(chunk));
    return true;
  });
  await runProjectCli(args);
  vi.restoreAllMocks();
  return chunks.join('');
}

it('creates a complete project contract and validates its saved revision', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sambl-project-source-'));
  directories.push(root);
  const contract = join(root, 'contract.json');
  const created = JSON.parse(await run(['create', '--out', contract]));
  expect(created).toMatchObject({ ok: true, action: 'create', out: contract });
  expect(JSON.parse(await readFile(contract, 'utf8'))).toEqual(createDefaultTokenContract());
  const validated = JSON.parse(await run(['validate', '--contract', contract]));
  expect(validated).toMatchObject({ ok: true, action: 'validate', revision: created.revision });
});

it('reports missing required options as structured CLI errors', async () => {
  const diagnostic = JSON.parse(await run(['validate']));
  expect(diagnostic).toMatchObject({
    ok: false,
    diagnostics: [{ code: 'INVALID_ARGUMENT', message: '--contract is required.' }],
  });
  expect(process.exitCode).toBe(1);
});
