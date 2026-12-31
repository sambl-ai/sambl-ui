import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requirePackageCi } from './release-ci.mjs';

const context = {
  GITHUB_REPOSITORY: 'sambl-ai/sambl-ui',
  GITHUB_REF: 'refs/heads/main',
  GITHUB_SHA: 'a'.repeat(40),
  GITHUB_TOKEN: 'test-only',
};
const success = {
  run_number: 10,
  head_repository: { full_name: context.GITHUB_REPOSITORY },
  head_branch: 'main',
  head_sha: context.GITHUB_SHA,
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  html_url: 'https://github.com/sambl-ai/sambl-ui/actions/runs/123',
};

function response(...runs) {
  return Response.json({ workflow_runs: runs, total_count: runs.length });
}

test('queries checks.yml for the exact branch and SHA without hiding failed runs', async () => {
  const run = await requirePackageCi(context, (url, options) => {
    assert.equal(url.origin, 'https://api.github.com');
    assert.equal(url.pathname, '/repos/sambl-ai/sambl-ui/actions/workflows/checks.yml/runs');
    assert.equal(url.searchParams.get('head_sha'), context.GITHUB_SHA);
    assert.equal(url.searchParams.get('branch'), 'main');
    assert.equal(url.searchParams.has('status'), false);
    assert.equal(options.headers.authorization, 'Bearer test-only');
    return response(success);
  });
  assert.deepEqual(run, success);
});

test('accepts a newer successful manual check after a failed push', async () => {
  const manual = { ...success, event: 'workflow_dispatch', run_number: 11 };
  const failed = { ...success, conclusion: 'failure' };
  assert.deepEqual(await requirePackageCi(context, () => response(failed, manual)), manual);
});

test('rejects missing CI and results for other commits, branches, forks or PRs', async () => {
  const unrelated = [
    { ...success, head_sha: 'b'.repeat(40) },
    { ...success, head_branch: 'preview' },
    { ...success, head_repository: { full_name: 'someone/sambl-ui' } },
    { ...success, event: 'pull_request' },
  ];
  for (const runs of [[], unrelated]) {
    await assert.rejects(
      requirePackageCi(context, () => response(...runs)),
      /Run Check packages/,
    );
  }
});

test('never falls back to an older success while the latest check is pending or unsuccessful', async () => {
  for (const [status, conclusion] of [
    ['queued', null],
    ['in_progress', null],
    ['completed', 'failure'],
    ['completed', 'cancelled'],
    ['completed', 'skipped'],
  ]) {
    const latest = { ...success, run_number: 11, event: 'workflow_dispatch', status, conclusion };
    await assert.rejects(
      requirePackageCi(context, () => response(success, latest)),
      new RegExp(`Run #11 is ${conclusion ?? status}`),
    );
  }
});

test('stops when GitHub denies access or returns only part of the history', async () => {
  await assert.rejects(
    requirePackageCi(context, () => new Response(null, { status: 403 })),
    /HTTP 403/,
  );
  await assert.rejects(
    requirePackageCi(context, () => Response.json({ workflow_runs: [success], total_count: 2 })),
    /Incomplete/,
  );
});
