import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  commit,
  context,
  fixture,
  publishFixture,
  releaseOrder,
  version,
} from './release-fixtures.mjs';
import { checkRelease, inspectRelease } from './release-plan.mjs';
import { assertPublishContext, releasePackages } from './release-publish.mjs';
import { publishedVersion, validateTag } from './release-registry.mjs';

test('checks six packed archives and immutable hashes', async (t) => {
  const { directory, entries } = await fixture(t);
  assert.deepEqual((await checkRelease(directory, commit)).packages, entries);
  assert.deepEqual(await inspectRelease(directory), entries);
  assert.equal(entries.at(-1)?.name, '@sambl/create-app');
  assert.equal(entries.at(-1)?.file, `sambl-create-app-${version}.tgz`);
  assert(entries.every(({ name }) => name.startsWith('@sambl/')));
  await writeFile(join(directory, entries[0].file), 'changed after verification');
  await assert.rejects(checkRelease(directory, commit));
});

test('rejects extra application archives before the release can be verified', async (t) => {
  const { directory } = await fixture(t);
  await writeFile(join(directory, 'sambl-ui-storybook-0.1.0.tgz'), 'private application');
  await assert.rejects(checkRelease(directory, commit), /only the six Sambl release archives/);
});

test('rejects stale CLI dependencies and incorrect repository metadata', async (t) => {
  const { directory, entries } = await fixture(t);
  const cli = entries.at(-1);
  const source = join(directory, 'changed');
  const packageRoot = join(source, 'package');
  await mkdir(packageRoot, { recursive: true });
  const original = JSON.parse(
    execFileSync('tar', ['-xOzf', join(directory, cli.file), 'package/package.json']),
  );
  await writeFile(join(packageRoot, 'package.json'), JSON.stringify(original));
  await writeFile(join(packageRoot, 'README.md'), 'test');
  await writeFile(join(packageRoot, 'LICENSE'), 'MIT');
  await mkdir(join(packageRoot, 'packed-templates', 'blobs'), { recursive: true });
  for (const [index, template] of ['next', 'tanstack'].entries()) {
    await mkdir(join(packageRoot, 'packed-templates', template), { recursive: true });
    await writeFile(
      join(packageRoot, 'packed-templates', template, '_files.json'),
      JSON.stringify([{ path: 'package.json', file: `blobs/${index}` }]),
    );
    await writeFile(
      join(packageRoot, 'packed-templates', 'blobs', String(index)),
      JSON.stringify({
        dependencies: Object.fromEntries(
          ['@sambl/token-contract', '@sambl/ui-config', '@sambl/ui', '@sambl/icons'].map(
            (dependency) => [dependency, dependency === '@sambl/ui' ? '0.0.1' : version],
          ),
        ),
      }),
    );
  }
  execFileSync('tar', ['-czf', join(directory, cli.file), 'package'], { cwd: source });
  await assert.rejects(inspectRelease(directory), /requires @sambl\/ui/);
  original.repository.url = 'git+https://github.com/example/other.git';
  await writeFile(join(packageRoot, 'package.json'), JSON.stringify(original));
  execFileSync('tar', ['-czf', join(directory, cli.file), 'package'], { cwd: source });
  await assert.rejects(inspectRelease(directory));
});

test('plans a release and detects changed versions on retry', async (t) => {
  const { directory, entries } = await fixture(t);
  const statuses = new Map();
  const lookup = async (url) => {
    const requestedName = decodeURIComponent(new URL(url).pathname.split('/')[1]);
    const match = entries.find((entry) => entry.name === requestedName);
    assert(match);
    const entry = statuses.get(match.name);
    return entry ? { status: 200, json: async () => entry } : { status: 404 };
  };
  const plan = await releasePackages({ directory, commit, tag: 'beta', fetchVersion: lookup });
  assert.equal(plan.pending.length, 6);
  const first = entries[0];
  const bytes = await readFile(join(directory, first.file));
  statuses.set(first.name, {
    name: first.name,
    version,
    dist: { integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}` },
  });
  assert.equal(await publishedVersion(first, directory, lookup), true);
  const retry = await releasePackages({ directory, commit, tag: 'beta', fetchVersion: lookup });
  assert.equal(retry.existing, 1);
  const missingTag = (url) =>
    new URL(url).pathname.endsWith('/next') ? { status: 404 } : lookup(url);
  await assert.rejects(
    releasePackages({ directory, commit, tag: 'next', fetchVersion: missingTag }),
    /Check npm dist-tag next/,
  );
  statuses.get(first.name).dist.integrity = 'sha512-mismatch';
  await assert.rejects(
    releasePackages({ directory, commit, tag: 'beta', fetchVersion: lookup }),
    /differs/,
  );
});

test('publishes verified archives in dependency order and skips them on retry', async (t) => {
  const { options, names } = await publishFixture(t);
  const result = await releasePackages(options);
  assert.equal(result.pending.length, 6);
  assert.equal((await releasePackages(options)).existing, 6);
  assert.equal(options.clock.now(), 0);
  assert.deepEqual(names, releaseOrder);
});

test('a failed upload stops later writes and the next run only publishes the missing CLI', async (t) => {
  const { options, names } = await publishFixture(t);
  const publishArchive = async (archive, tag) => {
    if (archive.includes('sambl-create-app-')) throw new Error('CLI upload failed');
    await options.publishArchive(archive, tag);
  };
  await assert.rejects(releasePackages({ ...options, publishArchive }), /CLI upload failed/);
  assert.deepEqual(names, releaseOrder.slice(0, 5));
  const plan = await releasePackages({ ...options, publish: false });
  assert.equal(plan.existing, 5);
  assert.deepEqual(
    plan.pending.map(({ name }) => name),
    ['@sambl/create-app'],
  );
  assert.equal(names.length, 5);
  assert.equal((await releasePackages(options)).existing, 5);
  assert.deepEqual(names, releaseOrder);
});

test('stops at the first npm CLI error and never retries an upload', async (t) => {
  const { options, names } = await publishFixture(t);
  const publishArchive = async (archive, tag) => {
    await options.publishArchive(archive, tag);
    throw new Error('Uncertain upload');
  };
  await assert.rejects(releasePackages({ ...options, publishArchive }), /Uncertain upload/);
  assert.deepEqual(names, [releaseOrder[0]]);
  assert.equal(options.clock.now(), 0);
});

test('never treats registry errors as a missing version during preflight', async (t) => {
  const { options, names } = await publishFixture(t);
  const fetchVersion = (url) => ({
    status: new URL(url).pathname.endsWith(`/${version}`) ? 404 : 503,
  });
  await assert.rejects(releasePackages({ ...options, fetchVersion }), /Registry HTTP 503/);
  assert.deepEqual(names, []);
});

test('a conflict on the last package blocks every write before publishing starts', async (t) => {
  const { options, names } = await publishFixture(t);
  const fetchVersion = (url) =>
    decodeURIComponent(url).includes('@sambl/create-app')
      ? Response.json({ name: '@sambl/create-app', version, dist: { integrity: 'sha512-other' } })
      : { status: 404 };
  await assert.rejects(
    releasePackages({ ...options, fetchVersion }),
    /differs from verified archive/,
  );
  assert.deepEqual(names, []);
});

test('requires a main workflow run and a prerelease tag', () => {
  validateTag('beta', [{ version }]);
  assert.throws(() => validateTag('latest', [{ version }]));
  assertPublishContext(commit, context);
  assert.throws(() =>
    assertPublishContext(commit, { ...context, GITHUB_REF: 'refs/heads/feature' }),
  );
});

test('accepting all six archives finishes publication without any more registry reads', async (t) => {
  const { options, names } = await publishFixture(t, 368_000);
  const fetchVersion = (url, init) => {
    assert.equal(names.length, 0, 'unexpected registry read after submission started');
    return options.fetchVersion(url, init);
  };
  const result = await releasePackages({ ...options, fetchVersion });
  assert.equal(result.pending.length, 6);
  assert.equal(options.clock.now(), 0);
  assert.deepEqual(names, releaseOrder);
});

test('a dry-run plan or a different tag cannot authorize an upload', async (t) => {
  const { options, names } = await publishFixture(t);
  await assert.rejects(releasePackages({ ...options, tag: 'next' }), /Publish tag/);
  const path = join(options.directory, 'release-plan.json');
  const plan = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify({ ...plan, publishTag: null }));
  await assert.rejects(releasePackages(options), /Publish tag/);
  assert.deepEqual(names, []);
});
