import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release-plan.mjs';

const registry = 'https://registry.npmjs.org';

export function validateTag(tag, packages) {
  assert.match(tag, /^[a-z][a-z0-9.-]*$/);
  assert(!tag.startsWith('v'), 'Use an npm dist-tag, not a version');
  if (packages.some(({ version }) => version.includes('-'))) {
    assert.notEqual(tag, 'latest', 'Prerelease packages require a non-latest dist-tag');
  }
}

export async function publishedVersion(entry, directory, fetchVersion = fetch) {
  const url = `${registry}/${encodeURIComponent(entry.name)}/${encodeURIComponent(entry.version)}`;
  const response = await fetchVersion(url, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
  });
  if (response.status === 404) return false;
  assert.equal(response.status, 200, `Registry lookup failed for ${entry.name}@${entry.version}`);
  const metadata = await response.json();
  assert.equal(metadata.name, entry.name);
  assert.equal(metadata.version, entry.version);
  const archive = await readFile(join(directory, entry.file));
  const digest = `sha512-${createHash('sha512').update(archive).digest('base64')}`;
  assert.equal(
    metadata.dist?.integrity,
    digest,
    `Published ${entry.name}@${entry.version} differs from verified archive`,
  );
  return true;
}

async function assertPublishedTag(entry, tag, lookup) {
  const response = await lookup(`${registry}/${encodeURIComponent(entry.name)}/${tag}`, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
  });
  const metadata = response.status === 200 ? await response.json() : undefined;
  assert(
    metadata?.name === entry.name && metadata.version === entry.version,
    `Check npm dist-tag ${tag} for ${entry.name}@${entry.version} before retrying. No tags were changed.`,
  );
}

export function assertPublishContext(commit, context = process.env) {
  assert.equal(context.GITHUB_REPOSITORY, 'sambl-ai/sambl-ui');
  assert.equal(context.GITHUB_REF, 'refs/heads/main');
  assert.equal(context.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(context.GITHUB_SHA, commit);
}

export async function releasePackages({
  directory,
  commit,
  tag,
  publish = false,
  fetchVersion,
  publishArchive,
  context,
}) {
  const plan = await checkRelease(directory, commit);
  validateTag(tag, plan.packages);
  const lookup = fetchVersion ?? fetch;
  const states = [];
  for (const entry of plan.packages) {
    const exists = await publishedVersion(entry, directory, lookup);
    if (exists) await assertPublishedTag(entry, tag, lookup);
    states.push(exists);
  }
  const pending = plan.packages.filter((_, index) => !states[index]);
  if (!publish) return { pending, existing: plan.packages.length - pending.length };
  assertPublishContext(commit, context);
  for (const entry of pending) {
    const archive = join(directory, entry.file);
    if (publishArchive) await publishArchive(archive, tag);
    else
      execFileSync(
        'npm',
        ['publish', archive, '--access', 'public', '--tag', tag, '--ignore-scripts'],
        {
          stdio: 'inherit',
        },
      );
    // Do not continue to dependents until the preceding package is available.
    let available = false;
    for (let attempt = 0; attempt < 15; attempt++) {
      available = await publishedVersion(entry, directory, lookup);
      if (available) break;
      await new Promise((done) => setTimeout(done, 2000));
    }
    assert(available, `Registry did not expose ${entry.name}@${entry.version} after publication`);
    await assertPublishedTag(entry, tag, lookup);
  }
  return { pending, existing: plan.packages.length - pending.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, directory, commit, tag] = process.argv.slice(2);
  assert(['plan', 'publish'].includes(mode), 'Use plan or publish');
  assert(directory && commit && tag, 'Pass archive directory, commit SHA and npm tag');
  const result = await releasePackages({
    directory: resolve(directory),
    commit,
    tag,
    publish: mode === 'publish',
  });
  console.log(`${mode}: ${result.pending.length} pending, ${result.existing} verified existing`);
}
