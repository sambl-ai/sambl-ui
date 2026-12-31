import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import { canonicalJsonValue } from '../../internal/json';
import { runUiProject, type UiProjectChange, type UiProjectRequest } from '..';

const size = ['core', 'size', '300'];
const brand = ['core', 'palette', 'brand', '500'];
const changes: UiProjectChange[] = [
  {
    path: brand,
    value: {
      collection: 'theme',
      valueType: 'color',
      values: { light: '#006655', dark: '#55EEBB' },
    },
  },
  { path: size, value: 36 },
];

async function initial() {
  const created = await runUiProject({ schemaVersion: 1, action: 'create' });
  if (!created.ok) throw new Error(JSON.stringify(created.diagnostics));
  return {
    schemaVersion: 1,
    action: 'apply',
    contract: created.contract,
    baseRevision: created.revision,
    changes,
  } as const;
}

describe('local project requests', () => {
  it('creates the real starter and hashes imports independently of object key order', async () => {
    const request = await initial();
    const starter = createDefaultTokenContract();
    expect(request.contract).toEqual(starter);
    expect(request.baseRevision).toBe(
      createHash('sha256').update(canonicalJsonValue(starter)).digest('hex'),
    );
    const reordered = {
      ...starter,
      core: Object.fromEntries(Object.entries(starter.core).reverse()),
    } as typeof starter;
    const checked = await runUiProject({
      schemaVersion: 1,
      action: 'validate',
      contract: reordered,
    });
    expect(checked).toMatchObject({ ok: true, revision: request.baseRevision, changedPaths: [] });
    starter.core.palette.brand['500'] = {
      type: 'color',
      value: '#336699',
      description: 'Custom brand',
    };
    const imported = await runUiProject({ schemaVersion: 1, action: 'create', contract: starter });
    if (!imported.ok) throw new Error(JSON.stringify(imported.diagnostics));
    expect(imported.revision).not.toBe(request.baseRevision);
    expect(imported.contract).toEqual(starter);
    expect(imported.contract.core).not.toBe(starter.core);
  });

  it('previews and applies exactly the same candidate without mutating or retaining request objects', async () => {
    const request = await initial();
    const preview = await runUiProject({ ...request, action: 'preview' });
    const applied = await runUiProject(request);
    expect(preview).toEqual(applied);
    if (!applied.ok) throw new Error(JSON.stringify(applied.diagnostics));
    expect(applied.changedPaths).toEqual([brand, size]);
    expect(applied.contract.core.palette.brand['500'].value).toEqual(changes[0].value);
    expect(applied.contract.core.palette.brand['500'].value).not.toBe(changes[0].value);
    expect(applied.contract.core.size?.['300'].value).toBe(36);
    expect(request.contract).toEqual(createDefaultTokenContract());
    expect(await runUiProject({ ...request, contract: applied.contract })).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'CONFLICT_REVISION' }],
    });
    expect(
      await runUiProject({
        ...request,
        contract: applied.contract,
        baseRevision: applied.revision,
      }),
    ).toMatchObject({ ok: true, revision: applied.revision, changedPaths: [] });
  });

  it('does not let a caller change the input during asynchronous hashing', async () => {
    const request = await initial();
    const change = { path: size, value: 37 };
    const pending = runUiProject({ ...request, changes: [change] });
    request.contract.core.palette.brand['500'] = { type: 'color', value: '#000000' };
    change.value = 90;
    const result = await pending;
    if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
    expect(result.contract.core.size?.['300'].value).toBe(37);
    expect(result.contract.core.palette.brand['500'].type).toBe('modes');
  });

  it('rejects invalid JSON, structural edits, ambiguous paths and prototype traversal', async () => {
    const request = await initial();
    for (const bad of [
      [],
      [
        { path: size, value: 14 },
        { path: size, value: 15 },
      ],
      ...[
        'core.size.300',
        [],
        ['core', 'size'],
        [...size, 'value'],
        ['core', 'size', 'new'],
        ['components', 'items', 'button', 'layers', 'root'],
        ['core', 'size', 300],
        ['core', 'size', ''],
        ['semantic', 'styles', 'paint'],
        ['service', 'defaults', 'number'],
        ...['__proto__', 'constructor', 'prototype', 'toString'].map((key) => [
          'core',
          'size',
          key,
        ]),
      ].map((path) => [{ path, value: 12 }]),
      [{ path: size, value: Number.POSITIVE_INFINITY }],
      [{ path: size, value: undefined }],
      [{ path: size, value: null }],
      [{ path: size, value: 12, type: 'string' }],
      [{ path: size, value: { type: 'number', value: 12 } }],
      [{ path: size, value: JSON.parse('{"__proto__":{"polluted":true}}') }],
    ]) {
      const result = await runUiProject({ ...request, changes: bad } as UiProjectRequest);
      expect(result.ok, JSON.stringify(bad)).toBe(false);
      expect(result).not.toHaveProperty('contract');
    }
    expect({}).not.toHaveProperty('polluted');
    expect(request.contract).toEqual(createDefaultTokenContract());
  });

  it('validates both the original and complete candidate, including references, cycles and all modes', async () => {
    const request = await initial();
    const path = ['semantic', 'colors', 'content', 'brand-primary'];
    const reject = async (change: UiProjectChange, code: string) => {
      const result = await runUiProject({
        ...request,
        changes: [{ path: ['core', 'size', '500'], value: 50 }, change],
      });
      expect(result).toMatchObject({ ok: false, diagnostics: [{ code }] });
      expect(result).not.toHaveProperty('contract');
    };
    await reject({ path: size, value: '12px' }, 'TYPE_MISMATCH');
    await reject({ path, value: '{core.palette.missing.500}' }, 'REF_NOT_FOUND');
    await reject({ path, value: '{semantic.colors.content.brand-primary}' }, 'CYCLE_DETECTED');
    await reject(
      {
        path: brand,
        value: {
          collection: 'theme',
          valueType: 'color',
          values: { light: '#000000', dark: 'oops' },
        },
      },
      'TYPE_MISMATCH',
    );
    await reject(
      {
        path: brand,
        value: { collection: 'theme', valueType: 'color', values: { light: '#000000' } },
      },
      'INVALID_CHANGE',
    );
    await reject(
      {
        path: brand,
        value: {
          collection: 'theme',
          valueType: 'string',
          values: { light: '#000000', dark: '#ffffff' },
        },
      },
      'INVALID_CHANGE',
    );
    expect(request.contract).toEqual(createDefaultTokenContract());
    request.contract.core.palette.brand['500'] = { type: 'color', value: 'invalid' };
    expect(await runUiProject(request)).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'TYPE_MISMATCH' }],
    });
  });

  it('accepts typed effect values and rejects unrelated object properties', async () => {
    const request = await initial();
    const path = ['semantic', 'scale-card'];
    request.contract.semantic['scale-card'] = { type: 'transform', value: { scale: 1 } };
    const current = await runUiProject({
      schemaVersion: 1,
      action: 'validate',
      contract: request.contract,
    });
    if (!current.ok) throw new Error(JSON.stringify(current.diagnostics));
    const edit = { ...request, baseRevision: current.revision };
    expect(
      await runUiProject({ ...edit, changes: [{ path, value: { scale: 1.1 } }] }),
    ).toMatchObject({
      ok: true,
      changedPaths: [path],
    });
    expect(
      await runUiProject({ ...edit, changes: [{ path, value: { inset: true } }] }),
    ).toMatchObject({
      ok: false,
      diagnostics: [{ code: 'INVALID_CHANGE' }],
    });
  });

  it('never substitutes the starter for a malformed request or invalid imported contract', async () => {
    const request = await initial();
    for (const data of [
      { action: 'create', contract: null },
      { action: 'validate' },
      { action: 'create', contract: {} },
      { action: 'create', contract: { ...request.contract, core: {} } },
      { action: 'create', contract: { ...request.contract, schemaVersion: 2 } },
      ...[{}, { modes: [] }, { modes: ['a', 'a'] }, { modes: [42] }].map((extra) => ({
        action: 'validate',
        contract: {
          ...request.contract,
          modeCollections: { ...request.contract.modeCollections, extra },
        },
      })),
      {
        action: 'create',
        contract: {
          ...request.contract,
          core: { palette: { brand: { bad: { type: 'weird', value: 1 } } } },
        },
      },
      { action: 'apply', contract: request.contract, changes },
      { action: 'create', changes },
      { action: 'other' },
      { action: 'create', schemaVersion: 2 },
    ]) {
      expect((await runUiProject({ schemaVersion: 1, ...data } as UiProjectRequest)).ok).toBe(
        false,
      );
    }
  });
});
