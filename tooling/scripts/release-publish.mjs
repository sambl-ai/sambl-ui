import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRelease } from './release-plan.mjs';
import { alreadyPublished, validateTag } from './release-registry.mjs';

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
  const states = await Promise.all(
    plan.packages.map((entry) => alreadyPublished(entry, directory, tag, lookup)),
  );
  const pending = plan.packages.filter((_, index) => !states[index]);
  if (!publish) return { pending, existing: plan.packages.length - pending.length };
  assertPublishContext(commit, context);
  assert.equal(plan.publishTag, tag, 'Publish tag must match the verified release request');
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
  // npm scans accepted uploads asynchronously. Registry visibility is checked separately.
  return { pending, existing: plan.packages.length - pending.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, directory, commit, tag, summary] = process.argv.slice(2);
  assert(['plan', 'publish'].includes(mode), 'Use plan or publish');
  assert(directory && commit && tag, 'Pass archive directory, commit SHA and npm tag');
  const result = await releasePackages({
    directory: resolve(directory),
    commit,
    tag,
    publish: mode === 'publish',
  });
  const { pending, existing } = result;
  if (mode === 'plan') {
    console.log(`Plan: ${pending.length} pending, ${existing} verified existing`);
  } else {
    const message = [
      `## npm accepted ${pending.length} uploads (${tag})`,
      `${existing} existing archives already matched. npm may still be scanning new versions.`,
      'See [Check npm availability](https://github.com/sambl-ai/sambl-ui/actions/workflows/verify-npm.yml) for the independent registry result. Do not republish to check availability.',
    ].join('\n\n');
    console.log(message);
    if (summary) await appendFile(summary, `${message}\n`);
  }
}
