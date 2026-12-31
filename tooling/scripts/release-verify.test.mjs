import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { commit, publishFixture, releaseOrder, version } from './release-fixtures.mjs';
import { releasePackages } from './release-publish.mjs';
import { verifyAvailability } from './release-verify.mjs';

async function accepted(t, delay = 0) {
  const { options, names, published } = await publishFixture(t, delay);
  await releasePackages(options);
  const { directory, clock, fetchVersion } = options;
  const summary = join(directory, 'summary.md');
  return { names, published, check: { directory, commit, clock, fetchVersion, summary } };
}

test('checks exactly the accepted archives after six 127s delays without writing again', async (t) => {
  const { names, check } = await accepted(t, 127_000);
  const downloads = [];
  const fetchVersion = (url, init) => {
    if (new URL(url).pathname.endsWith('.tgz')) downloads.push(url);
    return check.fetchVersion(url, init);
  };
  await verifyAvailability({ ...check, fetchVersion });
  assert.equal(downloads.length, 6);
  assert.match(await readFile(check.summary, 'utf8'), /All 6 npm archives verified \(beta\)/);
  assert.deepEqual(names, releaseOrder);
});

test('run 13: UI appears after 368s, other downloads finish on their first read', async (t) => {
  const { names, check } = await accepted(t);
  const urls = new Set();
  const fetchVersion = (url, init) => {
    const { pathname } = new URL(url);
    if (decodeURIComponent(pathname.split('/')[1]) === '@sambl/ui') {
      assert(!urls.has(url), 'do not reuse cached metadata URLs');
      urls.add(url);
      if (check.clock.now() < 368_000) return { status: 404 };
    } else if (pathname !== `/@sambl/ui/-/ui-${version}.tgz`) {
      assert.equal(check.clock.now(), 0);
    }
    return check.fetchVersion(url, init);
  };
  await verifyAvailability({ ...check, fetchVersion });
  assert(check.clock.now() >= 368_000);
  assert(urls.size < 16);
  assert.deepEqual(names, releaseOrder);
});

test('backs off for transient reads, a stale tag, then an unavailable tarball', async (t) => {
  const { check } = await accepted(t);
  let attempts = 0;
  const fetchVersion = (url, init) => {
    const path = decodeURIComponent(new URL(url).pathname);
    if (path === `/@sambl/icons/${version}`) {
      attempts += 1;
      if (attempts === 1) return { status: 429 };
      if (attempts === 2) return { status: 503 };
      if (attempts === 3) throw new DOMException('Read timed out', 'TimeoutError');
    }
    if (path === '/@sambl/icons/beta' && attempts === 4)
      return Response.json({ name: '@sambl/icons', version: '0.0.1' });
    if (path.startsWith('/@sambl/icons/-/') && attempts === 5) return { status: 404 };
    return check.fetchVersion(url, init);
  };
  await verifyAvailability({ ...check, fetchVersion });
  assert.equal(attempts, 6);
});

test('checks the package document and tarball if the exact version endpoint lags', async (t) => {
  const { check } = await accepted(t);
  const fetchVersion = (url, init) =>
    new URL(url).pathname.endsWith(`/${version}`) ? { status: 404 } : check.fetchVersion(url, init);
  await verifyAvailability({ ...check, fetchVersion });
  assert.equal(check.clock.now(), 0);
});

test('lists only missing versions and allows a read-only recheck from the original plan', async (t) => {
  const { check, names } = await accepted(t);
  const fetchVersion = (url, init) =>
    decodeURIComponent(new URL(url).pathname).startsWith('/@sambl/icons/')
      ? { status: 404 }
      : check.fetchVersion(url, init);
  await assert.rejects(
    verifyAvailability({ ...check, fetchVersion }),
    /Unconfirmed: @sambl\/icons@/,
  );
  const summary = await readFile(check.summary, 'utf8');
  assert.match(summary, /re-run only Check npm availability/);
  assert.doesNotMatch(summary, /@sambl\/ui@|All 6/);
  await verifyAvailability(check);
  assert.deepEqual(names, releaseOrder);
});

test('scans longer than 15 minutes are unconfirmed on first observation and strict on recheck', async (t) => {
  const { check, names } = await accepted(t, 16 * 60_000);
  // Capture the workflow command before Actions annotates CI with fixture data.
  const warning = t.mock.method(console, 'warn', () => {});
  assert.equal(await verifyAvailability({ ...check, observe: true }), 'unconfirmed');
  assert.equal(warning.mock.callCount(), 1);
  assert.match(
    warning.mock.calls[0].arguments[0],
    /^::warning title=npm availability unconfirmed::/,
  );
  const summary = await readFile(check.summary, 'utf8');
  assert.match(summary, /npm availability unconfirmed/);
  assert.doesNotMatch(summary, /All 6 npm archives verified/);
  await assert.rejects(verifyAvailability(check), /Unconfirmed/);
  await check.clock.sleep(16 * 60_000);
  assert.equal(await verifyAvailability(check), 'verified');
  assert.equal(warning.mock.callCount(), 1);
  assert.deepEqual(names, releaseOrder);
});

test('the initial observer fails on persistent registry errors and tag conflicts', async (t) => {
  const { check } = await accepted(t);
  const options = { ...check, observe: true };
  await assert.rejects(
    verifyAvailability({ ...options, fetchVersion: () => ({ status: 503 }) }),
    /Registry HTTP 503/,
  );
  const fetchVersion = (url, init) => {
    const path = decodeURIComponent(new URL(url).pathname);
    if (path.startsWith('/@sambl/icons/')) return { status: 404 };
    if (path === '/@sambl/ui/beta') return Response.json({ name: '@sambl/ui', version: '0.0.1' });
    return check.fetchVersion(url, init);
  };
  await assert.rejects(verifyAvailability({ ...options, fetchVersion }), /dist-tag beta is 0.0.1/);
});

test('wrong commit, registry denial, or different contents are hard failures', async (t) => {
  const { published, check } = await accepted(t);
  const denied = () => ({ status: 403 });
  await assert.rejects(
    verifyAvailability({ ...check, commit: 'a'.repeat(40), fetchVersion: denied }),
    /strictly equal/,
  );
  await assert.rejects(verifyAvailability({ ...check, fetchVersion: denied }), /HTTP 403/);
  const replaced = (url, init) =>
    new URL(url).pathname.endsWith('.tgz')
      ? new Response('different tarball')
      : check.fetchVersion(url, init);
  await assert.rejects(
    verifyAvailability({ ...check, fetchVersion: replaced }),
    /Downloaded .* differs/,
  );
  published.get('@sambl/icons').dist.integrity = 'sha512-altered';
  await assert.rejects(verifyAvailability(check), /Published .* differs/);
  assert.equal(check.clock.now(), 0);
});

test('dry runs skip npm even when an older tag fallback is supplied', async (t) => {
  const { check } = await accepted(t);
  const path = join(check.directory, 'release-plan.json');
  const plan = JSON.parse(await readFile(path, 'utf8'));
  await writeFile(path, JSON.stringify({ ...plan, publishTag: null }));
  await verifyAvailability({
    ...check,
    legacyTag: 'latest',
    fetchVersion: () => assert.fail('dry run'),
  });
  assert.match(await readFile(check.summary, 'utf8'), /Dry run/);
  delete plan.publishTag;
  await writeFile(path, JSON.stringify(plan));
  await assert.rejects(verifyAvailability(check));
  await verifyAvailability({ ...check, legacyTag: 'beta' });
});
