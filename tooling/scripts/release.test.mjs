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

test('publishes verified archives in dependency order', async (t) => {
  const { directory, entries } = await fixture(t);
  const published = new Map();
  const names = [];
  const fetchVersion = async (url) => {
    const name = decodeURIComponent(new URL(url).pathname.split('/')[1]);
    const value = published.get(name);
    return value ? { status: 200, json: async () => value } : { status: 404 };
  };
  const context = {
    GITHUB_REPOSITORY: 'sambl-ai/sambl-ui',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_SHA: commit,
  };
  const publishArchive = async (archive, tag) => {
    assert.equal(tag, 'beta');
    const entry = entries.find(({ file }) => archive.endsWith(file));
    assert(entry);
    names.push(entry.name);
    const bytes = await readFile(archive);
    published.set(entry.name, {
      name: entry.name,
      version: entry.version,
      dist: { integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}` },
    });
  };
  const result = await releasePackages({
    directory,
    commit,
    tag: 'beta',
    publish: true,
    fetchVersion,
    publishArchive,
    context,
  });
  assert.equal(result.pending.length, 6);
  assert.deepEqual(
    names,
    packageOrder.map(([, name]) => name),
  );
});

test('requires a main workflow run and a prerelease tag', () => {
  validateTag('beta', [{ version }]);
  assert.throws(() => validateTag('latest', [{ version }]));
  const context = {
    GITHUB_REPOSITORY: 'sambl-ai/sambl-ui',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_SHA: commit,
  };
  assertPublishContext(commit, context);
  assert.throws(() =>
    assertPublishContext(commit, { ...context, GITHUB_REF: 'refs/heads/feature' }),
  );
});
