import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function requirePackageCi(context = process.env, request = fetch) {
  const {
    GITHUB_REPOSITORY: repo,
    GITHUB_REF: ref,
    GITHUB_SHA: sha,
    GITHUB_TOKEN: token,
  } = context;
  assert.equal(repo, 'sambl-ai/sambl-ui');
  assert.match(ref, /^refs\/heads\/.+$/, 'Select a branch for the release checks');
  assert.match(sha, /^[0-9a-f]{40}$/);
  assert(token, 'Checking package CI requires a GitHub token with actions:read');

  const branch = ref.slice('refs/heads/'.length);
  const url = new URL(`https://api.github.com/repos/${repo}/actions/workflows/checks.yml/runs`);
  url.search = new URLSearchParams({ head_sha: sha, branch, per_page: '100' });
  const response = await request(url, {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  assert(response.ok, `Cannot read Check packages for ${sha} (GitHub HTTP ${response.status})`);
  const { workflow_runs: runs, total_count: count } = await response.json();
  assert(Array.isArray(runs) && runs.length === count, 'Incomplete Check packages response');

  // Select the newest run before inspecting its conclusion. An older green run
  // must never hide a pending or unsuccessful run for the same commit.
  const [latest] = runs
    .filter(
      (run) =>
        run.head_sha === sha &&
        run.head_branch === branch &&
        run.head_repository?.full_name === repo &&
        (run.event === 'push' || run.event === 'workflow_dispatch'),
    )
    .sort((a, b) => b.run_number - a.run_number);
  assert(latest, `Run Check packages on ${branch} for ${sha} before preparing a release`);
  assert(
    latest.status === 'completed' && latest.conclusion === 'success',
    `Check packages for ${sha} must succeed. Run #${latest.run_number} is ${latest.conclusion ?? latest.status}. ${latest.html_url}`,
  );
  return latest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const run = await requirePackageCi();
  console.log(`Check packages succeeded for ${run.head_sha}. ${run.html_url}`);
}
