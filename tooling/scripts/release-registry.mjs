import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const registry = 'https://registry.npmjs.org';

export function validateTag(tag, packages) {
  assert.match(tag, /^[a-z][a-z0-9.-]*$/);
  assert(!tag.startsWith('v'), 'Use an npm dist-tag, not a version');
  if (packages.some(({ version }) => version.includes('-'))) {
    assert.notEqual(tag, 'latest', 'Prerelease packages require a non-latest dist-tag');
  }
}

class TemporaryRegistryError extends Error {}

async function registryResponse(
  path,
  entry,
  lookup,
  { timestamp = Date.now(), signal = AbortSignal.timeout(10_000) } = {},
) {
  // Avoid reusing cached 404s from before the upload.
  const url = `${registry}/${path}?check=${timestamp}`;
  const response = await lookup(url, {
    redirect: 'error',
    headers: {
      accept: path.endsWith('.tgz') ? '*/*' : 'application/json',
      'cache-control': 'no-cache',
    },
    cache: 'no-store',
    signal,
  });
  if (response.status === 404) return undefined;
  if (response.status === 429 || response.status >= 500) {
    throw new TemporaryRegistryError(`Registry HTTP ${response.status} for ${entry.name}`);
  }
  assert.equal(response.status, 200, `Cannot verify ${entry.name} (HTTP ${response.status})`);
  return response;
}

async function registryMetadata(entry, selector, lookup, request) {
  const suffix = selector ? `/${encodeURIComponent(selector)}` : '';
  const response = await registryResponse(
    encodeURIComponent(entry.name) + suffix,
    entry,
    lookup,
    request,
  );
  if (!response) return undefined;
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
    if (tagged?.version === entry.version) {
      await verifyArchive(entry, directory, tagged);
      return { verified: true };
    }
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

export async function alreadyPublished(entry, directory, tag, lookup) {
  const status = await publicationStatus(entry, directory, tag, lookup);
  if (status.missing) return false;
  assert(
    status.verified,
    `Check npm dist-tag ${tag} for ${entry.name}@${entry.version} before retrying. No tags were changed.`,
  );
  return true;
}

// Fetch the public tarball from the known registry only. A visible dist-tag
// alone is not evidence that a consumer can download the verified package.
async function checkTarball(entry, lookup, request) {
  const filename = `${entry.name.split('/')[1]}-${entry.version}.tgz`;
  const response = await registryResponse(`${entry.name}/-/${filename}`, entry, lookup, request);
  if (!response) return { unavailable: true, message: 'tarball returned 404' };
  const digest = createHash('sha256')
    .update(new Uint8Array(await response.arrayBuffer()))
    .digest('hex');
  assert.equal(
    digest,
    entry.sha256,
    `Downloaded ${entry.name}@${entry.version} differs from verified archive`,
  );
  return undefined;
}

export async function pendingReason(entry, directory, tag, lookup, request) {
  try {
    const status = await publicationStatus(entry, directory, tag, lookup, request);
    if (status.verified) return await checkTarball(entry, lookup, request);
    if (status.reason) return { unavailable: true, message: status.reason };
    return { message: `dist-tag ${tag} is ${status.taggedVersion ?? 'missing'}` };
  } catch (error) {
    if (
      error instanceof TemporaryRegistryError ||
      error.name === 'TimeoutError' ||
      (error instanceof TypeError && error.cause)
    )
      return { message: error.message || error.name };
    throw error;
  }
}
