import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'sambl-project-cli-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const cli = resolve('dist/ui-code-cli.js');
function run(args: string[], status = 0) {
  const result = spawnSync(process.execPath, [cli, 'project', ...args, '--json'], {
    cwd: dir,
    encoding: 'utf8',
  });
  expect(result.status, result.stdout + result.stderr).toBe(status);
  expect(result.stderr).toBe('');
  const parsed = JSON.parse(result.stdout) as {
    ok: boolean;
    revision: string;
    diagnostics: { code: string }[];
    changedPaths: string[][];
  };
  expect(parsed.ok).toBe(status === 0);
  expect(parsed).not.toHaveProperty('contract');
  return parsed;
}

const path = ['core', 'size', '300'];
const contract = ['--contract', 'contract.json'];
const patch = [...contract, '--changes', 'changes.json'];
const out = ['--out', 'contract.json'];
const writeChanges = (baseRevision: string, value: unknown) =>
  writeFileSync(
    join(dir, 'changes.json'),
    JSON.stringify({ baseRevision, changes: [{ path, value }] }),
  );

describe('installed project commands', () => {
  it('creates, previews without writing, commits in place and refuses replay', () => {
    const created = run(['create', ...out]);
    const file = join(dir, 'contract.json');
    const original = readFileSync(file, 'utf8');
    expect(JSON.parse(original)).toEqual(createDefaultTokenContract());
    const checked = run(['validate', ...contract]);
    expect(checked.revision).toBe(created.revision);
    writeChanges(checked.revision, 36);
    const planned = run(['preview', ...patch]);
    expect(planned).toMatchObject({
      changedPaths: [path],
      changes: [{ path, before: 32, after: 36 }],
    });
    expect(readFileSync(file, 'utf8')).toBe(original);
    expect(run(['apply', ...patch, ...out])).toMatchObject({
      revision: planned.revision,
      changedPaths: [path],
    });
    const saved = readFileSync(file, 'utf8');
    const expected = createDefaultTokenContract();
    if (!expected.core.size) throw new Error('Missing sizes');
    expected.core.size['300'].value = 36;
    expect(JSON.parse(saved)).toEqual(expected);
    expect(run(['apply', ...patch, ...out], 1).diagnostics[0].code).toBe('CONFLICT_REVISION');
    expect(readFileSync(file, 'utf8')).toBe(saved);
    expect(readdirSync(dir).sort()).toEqual(['changes.json', 'contract.json']);
  }, 20000);

  it('migrates legacy project category keys before validating and writing the contract', () => {
    const source = createDefaultTokenContract();
    const { categories, items } = source.components;
    if (!categories) throw new Error('Missing categories');
    categories['category:unsorted'] = { name: 'Remaining', order: 10 };
    delete categories.e0868887;
    items.button.category = 'category:unsorted';
    writeFileSync(join(dir, 'source.json'), JSON.stringify(source));
    const created = run(['create', '--contract', 'source.json', ...out]);
    const saved = JSON.parse(readFileSync(join(dir, 'contract.json'), 'utf8'));
    expect(saved.components.categories.e0868887).toEqual({ name: 'Remaining', order: 10 });
    expect(saved.components.categories).not.toHaveProperty('category:unsorted');
    expect(saved.components.items.button.category).toBe('categoryID:e0868887');
    expect(run(['validate', ...contract]).revision).toBe(created.revision);
  });

  it('imports real project data, supports a separate output and never clobbers another file', () => {
    const source = createDefaultTokenContract();
    source.core.palette.brand['500'] = { type: 'color', value: '#113355' };
    writeFileSync(join(dir, 'source.json'), JSON.stringify(source));
    const created = run(['create', '--contract', 'source.json', ...out]);
    const file = join(dir, 'contract.json');
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(source);
    writeChanges(created.revision, 37);
    run(['apply', ...patch, '--out', 'candidate.json']);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(source);
    expect(run(['create', ...out], 1).diagnostics[0].code).toBe('WRITE_FAILED');
    expect(run(['apply', ...patch, '--out', 'source.json'], 1).diagnostics[0].code).toBe(
      'WRITE_FAILED',
    );
    symlinkSync(file, join(dir, 'alias.json'));
    run(
      ['apply', '--contract', 'alias.json', '--changes', 'changes.json', '--out', 'alias.json'],
      1,
    );
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(source);
    expect(JSON.parse(readFileSync(join(dir, 'source.json'), 'utf8'))).toEqual(source);
    expect(readdirSync(dir).some((name) => name.endsWith('.sambl-tmp'))).toBe(false);
  }, 20000);

  it('fails closed on missing options, bad input, invalid edits and a busy destination', () => {
    const created = run(['create', ...out]);
    const file = join(dir, 'contract.json');
    const original = readFileSync(file, 'utf8');
    for (const args of [
      ['create'],
      ['validate'],
      ['apply', ...patch],
      ['validate', ...contract, ...out],
      ['preview', ...patch, ...out],
      ['create', ...out, ...out],
      ['apply', ...patch, '--reference', 'x', ...out],
    ]) {
      expect(run(args, 1).diagnostics[0].code).toBe('INVALID_ARGUMENT');
    }
    writeFileSync(join(dir, 'changes.json'), '{');
    expect(run(['apply', ...patch, ...out], 1).diagnostics[0].code).toBe('INVALID_JSON');
    writeChanges(created.revision, 'oops');
    expect(run(['apply', ...patch, ...out], 1).diagnostics[0].code).toBe('TYPE_MISMATCH');
    writeChanges(created.revision, 37);
    const lock = join(dir, '.contract.json.sambl-tmp');
    writeFileSync(lock, 'busy');
    expect(run(['apply', ...patch, ...out], 1).diagnostics[0].code).toBe('WRITE_FAILED');
    expect(readFileSync(lock, 'utf8')).toBe('busy');
    expect(readFileSync(file, 'utf8')).toBe(original);
  }, 20000);
});
