import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release-plan.mjs';

const registry = 'https://registry.npmjs.org';
// One shared deadline for the whole release, including delayed registry replicas.
const visibilityTimeoutMs = 5 * 60_000;
const pollIntervalMs = 5_000;

export function validateTag(tag, packages) {
  assert.match(tag, /^[a-z][a-z0-9.-]*$/);
  assert(!tag.startsWith('v'), 'Use an npm dist-tag, not a version');
  if (packages.some(({ version }) => version.includes('-'))) {
    assert.notEqual(tag, 'latest', 'Prerelease packages require a non-latest dist-tag');
  }
}

class TemporaryRegistryError extends Error {}

async function registryMetadata(
  entry,
  selector,
  lookup,
  { timestamp = Date.now(), signal = AbortSignal.timeout(10_000) } = {},
) {
  const suffix = selector ? `/${encodeURIComponent(selector)}` : '';
  // Avoid reusing cached 404s from before the upload.
  const url = `${registry}/${encodeURIComponent(entry.name)}${suffix}?check=${timestamp}`;
  const response = await lookup(url, {
    headers: { accept: 'application/json', 'cache-control': 'no-cache' },
    cache: 'no-store',
    signal,
  });
  if (response.status === 404) return undefined;
  if (response.status === 429 || response.status >= 500) {
    throw new TemporaryRegistryError(`Registry HTTP ${response.status} for ${entry.name}`);
  }
  assert.equal(response.status, 200, `Cannot verify ${entry.name} (HTTP ${response.status})`);
  const metadata = await response.json();
  assert.equal(metadata.name, entry.name);
  return metadata;
}

export async function publishedVersion(entry, directory, lookup = fetch, request = {}) {
  const metadata = await registryMetadata(entry, entry.version, lookup, request);
  if (!metadata) return false;
  await verifyArchive(entry, directory, metadata);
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

async function publicationStatus(entry, directory, tag, lookup, request) {
  if (await publishedVersion(entry, directory, lookup, request)) {
    const tagged = await registryMetadata(entry, tag, lookup, request);
    if (tagged?.version === entry.version) return { verified: true };
    return { taggedVersion: tagged?.version };
  }

  // Some replicas expose the package document before the version endpoint.
  const metadata = await registryMetadata(entry, undefined, lookup, request);
  if (!metadata) return { missing: true, reason: 'version and package returned 404' };
  assert(metadata.versions, `Missing npm versions for ${entry.name}`);
  const version = metadata.versions[entry.version];
  const taggedVersion = metadata['dist-tags']?.[tag];
  if (!version) {
    return { missing: taggedVersion !== entry.version, reason: 'version missing from package' };
  }
  await verifyArchive(entry, directory, version);
  return { verified: taggedVersion === entry.version, taggedVersion };
}

async function alreadyPublished(entry, directory, tag, lookup) {
  const status = await publicationStatus(entry, directory, tag, lookup);
  if (status.missing) return false;
  assert(
    status.verified,
    `Check npm dist-tag ${tag} for ${entry.name}@${entry.version} before retrying. No tags were changed.`,
  );
  return true;
}

async function pendingReason(entry, directory, tag, lookup, request) {
  try {
    const status = await publicationStatus(entry, directory, tag, lookup, request);
    if (status.verified) return undefined;
    return status.reason ?? `dist-tag ${tag} is ${status.taggedVersion ?? 'missing'}`;
  } catch (error) {
    if (
      error instanceof TemporaryRegistryError ||
      error.name === 'TimeoutError' ||
      (error instanceof TypeError && error.cause)
    )
      return error.message || error.name;
    throw error;
  }
}

async function waitForPublications(entries, directory, tag, lookup, clock) {
  const startedAt = clock.now();
  const deadline = startedAt + visibilityTimeoutMs;
  let nextLogAt = startedAt;
  let pending = entries;
  let details;
  while (pending.length > 0) {
    const timestamp = clock.now();
    if (timestamp >= deadline) break;
    const request = {
      timestamp,
      signal: AbortSignal.timeout(Math.min(10_000, deadline - timestamp)),
    };
    const reasons = await Promise.all(
      pending.map((entry) => pendingReason(entry, directory, tag, lookup, request)),
    );
    details = pending
      .flatMap(({ name, version }, index) =>
        reasons[index] !== undefined ? [`${name}@${version} (${reasons[index]})`] : [],
      )
      .join(', ');
    pending = pending.filter((_, index) => reasons[index] !== undefined);
    if (!pending.length) return;
    const now = clock.now();
    const pause = Math.min(pollIntervalMs, deadline - now);
    if (pause <= 0) break;
    if (now >= nextLogAt) {
      const elapsed = Math.floor((now - startedAt) / 1000);
      console.log(`Waiting for npm (${elapsed}s of ${visibilityTimeoutMs / 1000}s): ${details}`);
      nextLogAt = now + 30_000;
    }
    await clock.sleep(pause);
  }
  if (pending.length) {
    throw new Error(
      `npm verification timed out after ${visibilityTimeoutMs / 1000}s for ${details}. Check npm before retrying the release.`,
    );
  }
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
  const states = await Promise.all(
    plan.packages.map((entry) => alreadyPublished(entry, directory, tag, lookup)),
  );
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
  }
  // Only retry reads. All uploads have already been accepted by npm.
  await waitForPublications(pending, directory, tag, lookup, clock);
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
