import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release-plan.mjs';

const registry = 'https://registry.npmjs.org';
// The first two releases appeared in npm metadata 126–127 seconds after CLI success.
const visibilityTimeoutMs = 5 * 60_000;
const pollIntervalMs = 5_000;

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
  await verifyArchive(entry, directory, await response.json());
  return true;
}

async function verifyArchive(entry, directory, metadata) {
  assert.equal(metadata.name, entry.name);
  assert.equal(metadata.version, entry.version);
  const archive = await readFile(join(directory, entry.file));
  const digest = `sha512-${createHash('sha512').update(archive).digest('base64')}`;
  assert.equal(
    metadata.dist?.integrity,
    digest,
    `Published ${entry.name}@${entry.version} differs from verified archive`,
  );
}

async function alreadyPublished(entry, directory, tag, lookup) {
  let matches;
  if (await publishedVersion(entry, directory, lookup)) {
    const response = await lookup(`${registry}/${encodeURIComponent(entry.name)}/${tag}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    const metadata = response.status === 200 ? await response.json() : undefined;
    matches = metadata?.name === entry.name && metadata.version === entry.version;
  } else {
    // A previous upload can be visible in the package document before the version URL.
    const tags = await verifiedPackageTags(entry, directory, lookup);
    if (!tags) return false;
    matches = tags[tag] === entry.version;
  }
  assert(
    matches,
    `Check npm dist-tag ${tag} for ${entry.name}@${entry.version} before retrying. No tags were changed.`,
  );
  return true;
}

class TemporaryRegistryError extends Error {}

async function verifiedPackageTags(entry, directory, lookup, remainingMs = 10_000) {
  const response = await lookup(`${registry}/${encodeURIComponent(entry.name)}`, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(Math.min(10_000, remainingMs)),
  });
  if (response.status === 404) return undefined;
  if (response.status === 429 || response.status >= 500) {
    throw new TemporaryRegistryError(`Registry HTTP ${response.status} for ${entry.name}`);
  }
  assert.equal(response.status, 200, `Cannot verify ${entry.name} (HTTP ${response.status})`);
  const metadata = await response.json();
  assert.equal(metadata.name, entry.name);
  assert(metadata.versions, `Missing npm versions for ${entry.name}`);
  const version = metadata.versions[entry.version];
  if (!version) return undefined;
  await verifyArchive(entry, directory, version);
  return metadata['dist-tags'] ?? {};
}

async function waitForPublication(entry, directory, tag, lookup, clock) {
  const startedAt = clock.now();
  const deadline = startedAt + visibilityTimeoutMs;
  let nextLogAt = startedAt;
  const spec = `${entry.name}@${entry.version}`;
  let reason;
  for (;;) {
    const remaining = deadline - clock.now();
    if (remaining <= 0) break;
    try {
      const tags = await verifiedPackageTags(entry, directory, lookup, remaining);
      if (tags?.[tag] === entry.version) return;
      reason = tags ? `dist-tag ${tag} is ${tags[tag] ?? 'missing'}` : 'version missing';
    } catch (error) {
      if (
        !(error instanceof TemporaryRegistryError) &&
        error.name !== 'TimeoutError' &&
        !(error instanceof TypeError && error.cause)
      )
        throw error;
      reason = error.message;
    }
    const now = clock.now();
    const pause = Math.min(pollIntervalMs, deadline - now);
    if (pause <= 0) break;
    if (now >= nextLogAt) {
      const elapsed = Math.floor((now - startedAt) / 1000);
      console.log(
        `Waiting for npm to expose ${spec} (${reason}, ${elapsed}s of ${visibilityTimeoutMs / 1000}s).`,
      );
      nextLogAt = now + 30_000;
    }
    await clock.sleep(pause);
  }
  throw new Error(
    `npm publish succeeded for ${spec}, but verification timed out after ${visibilityTimeoutMs / 1000}s (${reason}). Check npm before retrying the release.`,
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
  clock = { now: Date.now, sleep },
}) {
  const plan = await checkRelease(directory, commit);
  validateTag(tag, plan.packages);
  const lookup = fetchVersion ?? fetch;
  const states = [];
  for (const entry of plan.packages) {
    states.push(await alreadyPublished(entry, directory, tag, lookup));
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
    // Only retry reads. The registry has already accepted the archive.
    await waitForPublication(entry, directory, tag, lookup, clock);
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
