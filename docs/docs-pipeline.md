# Documentation builds

**Build UI docs** runs on pull requests and `main` pushes that change the documentation, its assets, library dependencies, build tooling, or CI configuration. Manual dispatch is always available. One job builds local workspace dependencies, prerenders the pages and checks static routes. Four independent Chromium jobs run the entire production Playwright suite in shards of two workers each. The verified artifact job runs only after all four shards pass. It saves `sambl-ui-docs-<commit>-<attempt>` for 14 days. The workflow has read access to repository contents and no publication credentials.

The build job first uploads `docs-build-unverified-<run>` for the test jobs. Its stable name lets a failed shard download the same build when only failed jobs are rerun. That intermediate artifact expires after one day and has not passed the browser suite. When a shard fails, its traces and test results are uploaded as `docs-playwright-failure-<shard>-<run>-<attempt>` for seven days. The verified artifact is absent on a failed run.

The shared install action caches the pnpm store by lockfile and Turbo outputs by source hash, job, and optional `cache_scope` for matrices. The cache is available to checks and documentation jobs. Set `with: { cache: 'false' }` on a release workflow's install step to verify the release from a fresh install without restored build outputs. Browser shards skip the Turbo cache because they consume the same built site artifact. The build artifact also contains library distributions used by the browser tests. Each shard copies `dist/reference.json` into `public/reference.json` before starting.

To generate absolute canonical URLs and a sitemap, go to **Settings → Secrets and variables → Actions → Variables → New repository variable** and set `SAMBL_DOCS_ORIGIN` to the HTTPS origin of the site. Use the host alone, without a path, search string or hash. Leave the variable unset until a domain is ready. Rebuild the site when changing the value.

Download the artifact from the workflow run. Serve its contents from the root of a static host that resolves paths such as `/actions/button` to `/actions/button.html` and uses `404.html` for missing pages. Assets use absolute paths. A project subdirectory would need additional routing configuration.

To reproduce the build from a clean checkout, run the following commands in the repository root.

```sh
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm exec turbo run build --filter=@sambl/ui-docs
pnpm --filter @sambl/ui-docs exec playwright install chromium
SAMBL_REFERENCE_PRODUCTION=1 pnpm --filter @sambl/ui-docs test:e2e --workers=2 --fully-parallel
```

CI adds `--shard=1/4` through `--shard=4/4` to run the same suite across four jobs. A local run without `--shard` covers all tests.
