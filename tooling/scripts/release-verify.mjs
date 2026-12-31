import assert from 'node:assert/strict';
import { appendFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release-plan.mjs';
import { pendingReason, validateTag } from './release-registry.mjs';

// This observer has no publish credentials. Back off on unresolved reads only,
// including when npm has accepted a package but is still scanning the archive.
const delaysInSeconds = [0, 10, 20, 40, 80, 120, 120];

export async function verifyAvailability({
  directory,
  commit,
  fetchVersion = fetch,
  clock = { now: Date.now, sleep },
  summary,
  observe = false,
  legacyTag,
}) {
  const plan = await checkRelease(directory, commit);
  if (plan.publishTag === null) {
    await report('Dry run. No packages submitted for publication.', summary);
    return 'skipped';
  }
  const tag = plan.publishTag ?? legacyTag;
  validateTag(tag, plan.packages);
  let outstanding = plan.packages;
  let unresolved = [];
  for (const delay of delaysInSeconds) {
    if (delay) await clock.sleep(delay * 1000);
    const timestamp = clock.now();
    const reasons = await Promise.all(
      outstanding.map((entry) => pendingReason(entry, directory, tag, fetchVersion, { timestamp })),
    );
    unresolved = outstanding.flatMap(({ name, version }, index) => {
      const reason = reasons[index];
      return reason ? [{ ...reason, detail: `${name}@${version} (${reason.message})` }] : [];
    });
    if (!unresolved.length) break;
    console.log(`Still unconfirmed: ${unresolved.map(({ detail }) => detail).join(', ')}`);
    outstanding = outstanding.filter((_, index) => reasons[index] !== undefined);
  }

  if (unresolved.length) {
    const details = unresolved.map(({ detail }) => detail);
    const guidance =
      'Inspect npm and re-run only Check npm availability. Do not re-publish to refresh this result.';
    await report(
      [
        '## npm availability unconfirmed',
        ...details.map((reason) => `- ${reason}`),
        '',
        guidance,
      ].join('\n'),
      summary,
    );
    // npm sets no upper bound on scanning. Only an initial observation of
    // absent versions or archives can be inconclusive. Rechecks are strict.
    if (observe && unresolved.every(({ unavailable }) => unavailable)) {
      console.warn(
        `::warning title=npm availability unconfirmed::${details.join(', ')}. ${guidance}`,
      );
      return 'unconfirmed';
    }
    throw new Error(`Unconfirmed: ${details.join(', ')}. ${guidance}`);
  }
  await report(
    [
      `## All ${plan.packages.length} npm archives verified (${tag})`,
      `Commit ${commit}. Registry SHA-512, dist-tag and downloaded bytes match.`,
      ...plan.packages.map(({ name, version }) => `- ${name}@${version}`),
    ].join('\n'),
    summary,
  );
  return 'verified';
}

async function report(message, summary) {
  console.log(message);
  if (summary) await appendFile(summary, `${message}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [directory, commit, summary, mode, legacyTag] = process.argv.slice(2);
  assert(directory && commit, 'Pass archive directory and source commit SHA');
  assert(['observe', 'recheck'].includes(mode), 'Select observe or recheck');
  await verifyAvailability({
    directory: resolve(directory),
    commit,
    summary,
    observe: mode === 'observe',
    legacyTag,
  });
}
