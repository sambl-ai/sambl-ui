import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkRelease, inspectRelease, packageOrder, repositoryUrl } from './release-plan.mjs';
import {
  assertPublishContext,
  publishedVersion,
  releasePackages,
  validateTag,
} from './release-publish.mjs';

const commit = '0123456789abcdef0123456789abcdef01234567';
const version = '0.1.0-beta.0';
const releaseOrder = packageOrder.map(([, name]) => name);
const context = {
  GITHUB_REPOSITORY: 'sambl-ai/sambl-ui',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_SHA: commit,
};

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'sambl-release-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const entries = [];
  for (const [folder, name] of packageOrder) {
    const source = join(directory, `source-${folder}`);
    const packageRoot = join(source, 'package');
    await mkdir(packageRoot, { recursive: true });
    const dependencies = folder === 'ui-config' ? { '@sambl/token-contract': version } : {};
    const manifest = {
      name,
      version,
      license: 'MIT',
      repository: { type: 'git', url: repositoryUrl, directory: `packages/${folder}` },
      publishConfig: { access: 'public' },
      dependencies,
    };
    await writeFile(join(packageRoot, 'package.json'), JSON.stringify(manifest));
    await writeFile(join(packageRoot, 'README.md'), name);
    await writeFile(join(packageRoot, 'LICENSE'), 'MIT');
    if (folder === 'create-app') {
      const templateDependencies = Object.fromEntries(
        ['@sambl/token-contract', '@sambl/ui-config', '@sambl/ui', '@sambl/icons'].map(
          (dependency) => [dependency, version],
        ),
      );
      await mkdir(join(packageRoot, 'packed-templates', 'blobs'), { recursive: true });
      for (const [index, template] of ['next', 'tanstack'].entries()) {
        await mkdir(join(packageRoot, 'packed-templates', template), { recursive: true });
        await writeFile(
          join(packageRoot, 'packed-templates', template, '_files.json'),
          JSON.stringify([{ path: 'package.json', file: `blobs/${index}` }]),
        );
        await writeFile(
          join(packageRoot, 'packed-templates', 'blobs', String(index)),
          JSON.stringify({ dependencies: templateDependencies }),
        );
      }
    }
    const file = `${name.replace(/^@/, '').replace('/', '-')}-${version}.tgz`;
    execFileSync('tar', ['-czf', join(directory, file), 'package'], { cwd: source });
    const archive = await readFile(join(directory, file));
    entries.push({
      name,
      version,
      file,
      sha256: createHash('sha256').update(archive).digest('hex'),
    });
  }
  await writeFile(
    join(directory, 'release-plan.json'),
    JSON.stringify({ schemaVersion: 1, commit, packages: entries }),
  );
  return { directory, entries };
}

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
  const missingTag = (url) => (url.endsWith('/next') ? { status: 404 } : lookup(url));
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

async function publishFixture(t, visibilityDelayMs = 0) {
  const { directory, entries } = await fixture(t);
  const published = new Map();
  const visibleAt = new Map();
  const names = [];
  let elapsed = 0;
  const clock = {
    now: () => elapsed,
    sleep: async (ms) => {
      elapsed += ms;
    },
  };
  const fetchVersion = async (url, options) => {
    const [, encoded, selector] = new URL(url).pathname.split('/');
    const name = decodeURIComponent(encoded);
    const value = published.get(name);
    if (!value || elapsed < visibleAt.get(name)) return { status: 404 };
    if (selector) return Response.json(value);
    assert.equal(options.cache, 'no-store');
    assert(options.signal instanceof AbortSignal);
    return Response.json({ name, versions: { [version]: value }, 'dist-tags': { beta: version } });
  };
  const publishArchive = async (archive, tag) => {
    assert.equal(tag, 'beta');
    const entry = entries.find(({ file }) => archive.endsWith(file));
    assert(entry);
    names.push(entry.name);
    visibleAt.set(entry.name, elapsed + visibilityDelayMs);
    const bytes = await readFile(archive);
    published.set(entry.name, {
      name: entry.name,
      version: entry.version,
      dist: { integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}` },
    });
  };
  const options = {
    directory,
    commit,
    tag: 'beta',
    publish: true,
    fetchVersion,
    publishArchive,
    context,
    clock,
  };
  return { options, names, published };
}

test('publishes verified archives in dependency order and skips them on retry', async (t) => {
  const { options, names } = await publishFixture(t);
  const result = await releasePackages(options);
  assert.equal(result.pending.length, 6);
  assert.equal((await releasePackages(options)).existing, 6);
  assert.equal(options.clock.now(), 0);
  assert.deepEqual(names, releaseOrder);
});

test('waits for the version and tag before the next package without repeating a publish', async (t) => {
  const { options, names } = await publishFixture(t);
  const [first] = releaseOrder;
  const fetchVersion = async (url, init) => {
    const response = await options.fetchVersion(url, init);
    if (names.length !== 1) return response;
    const elapsed = options.clock.now();
    if (elapsed < 35_000) return { status: 404 };
    if (elapsed < 40_000) return { status: 503 };
    const metadata = await response.json();
    if (elapsed < 45_000) return Response.json({ name: first, versions: {} });
    if (elapsed < 50_000) metadata['dist-tags'].beta = '0.0.1';
    return Response.json(metadata);
  };
  await releasePackages({ ...options, fetchVersion });
  assert.equal(options.clock.now(), 50_000);
  assert.deepEqual(names, releaseOrder);
});

test('allows a 127-second registry delay for each upload without publishing twice', async (t) => {
  const { options, names } = await publishFixture(t, 127_000);
  await releasePackages(options);
  assert.equal(options.clock.now(), 130_000 * releaseOrder.length);
  assert.deepEqual(names, releaseOrder);
});

test('stops after five minutes when npm accepted the upload but does not expose it', async (t) => {
  const { options, names, published } = await publishFixture(t);
  const fetchVersion = () => ({ status: 404 });
  await assert.rejects(
    releasePackages({ ...options, fetchVersion }),
    /verification timed out after 300s/,
  );
  assert.equal(options.clock.now(), 300_000);
  assert.deepEqual(names, [releaseOrder[0]]);
  assert.equal(published.size, 1);
  // On retry the individual version URL is still stale, but the package document is current.
  const retryLookup = (url, init) =>
    url.endsWith(`/${version}`) ? { status: 404 } : options.fetchVersion(url, init);
  assert.equal((await releasePackages({ ...options, fetchVersion: retryLookup })).existing, 1);
  assert.deepEqual(names, releaseOrder);
});

test('never treats registry errors as a missing version during preflight', async (t) => {
  const { options, names } = await publishFixture(t);
  const fetchVersion = (url) => ({ status: url.endsWith(`/${version}`) ? 404 : 503 });
  await assert.rejects(releasePackages({ ...options, fetchVersion }), /Registry HTTP 503/);
  assert.deepEqual(names, []);
});

test('rejects a different archive immediately after publishing', async (t) => {
  const { options, names, published } = await publishFixture(t);
  const publishArchive = async (archive, tag) => {
    await options.publishArchive(archive, tag);
    published.get(names[0]).dist.integrity = 'sha512-mismatch';
  };
  await assert.rejects(
    releasePackages({ ...options, publishArchive }),
    /differs from verified archive/,
  );
  assert.equal(options.clock.now(), 0);
  assert.deepEqual(names, [releaseOrder[0]]);
});

test('requires a main workflow run and a prerelease tag', () => {
  validateTag('beta', [{ version }]);
  assert.throws(() => validateTag('latest', [{ version }]));
  assertPublishContext(commit, context);
  assert.throws(() =>
    assertPublishContext(commit, { ...context, GITHUB_REF: 'refs/heads/feature' }),
  );
});
