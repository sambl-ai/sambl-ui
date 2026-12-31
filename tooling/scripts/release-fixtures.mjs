import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packageOrder, repositoryUrl } from './release-plan.mjs';

export const commit = '0123456789abcdef0123456789abcdef01234567';
export const version = '0.1.0-beta.0';
export const releaseOrder = packageOrder.map(([, name]) => name);
export const context = {
  GITHUB_REPOSITORY: 'sambl-ai/sambl-ui',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_EVENT_NAME: 'workflow_dispatch',
  GITHUB_SHA: commit,
};

export async function fixture(t) {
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
    JSON.stringify({ schemaVersion: 1, commit, publishTag: 'beta', packages: entries }),
  );
  return { directory, entries };
}

export async function publishFixture(t, visibilityDelayMs = 0) {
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
    const { pathname } = new URL(url);
    if (pathname.endsWith('.tgz')) {
      const entry = entries.find(
        ({ name }) => pathname === `/${name}/-/${name.split('/')[1]}-${version}.tgz`,
      );
      assert(entry, `Unexpected tarball URL ${url}`);
      assert(published.has(entry.name) && elapsed >= visibleAt.get(entry.name));
      return new Response(await readFile(join(directory, entry.file)));
    }
    const [, encoded, selector] = new URL(url).pathname.split('/');
    const name = decodeURIComponent(encoded);
    const value = published.get(name);
    if (!value || elapsed < visibleAt.get(name)) return { status: 404 };
    assert.equal(options.cache, 'no-store');
    assert(options.signal instanceof AbortSignal);
    if (selector) return Response.json(value);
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
