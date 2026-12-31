# Documentation builds

**Build UI docs** runs on pull requests, pushes to `main` and manual dispatch. It builds local workspace dependencies, prerenders the pages, checks static routes, runs the production Playwright suite in Chromium and saves the site as `sambl-ui-docs-<commit>` for 14 days. It has read access to repository contents and no publication credentials.

To generate absolute canonical URLs and a sitemap, go to **Settings → Secrets and variables → Actions → Variables → New repository variable** and set `SAMBL_DOCS_ORIGIN` to the HTTPS origin of the site. Use the host alone, without a path, search string or hash. Leave the variable unset until a domain is ready. Rebuild the site when changing the value.

Download the artifact from the workflow run. Serve its contents from the root of a static host that resolves paths such as `/actions/button` to `/actions/button.html` and uses `404.html` for missing pages. Assets use absolute paths. A project subdirectory would need additional routing configuration.

To reproduce the build from a clean checkout, run the following commands in the repository root.

```sh
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm exec turbo run build --filter=@sambl/ui-docs
pnpm --filter @sambl/ui-docs exec playwright install chromium
SAMBL_REFERENCE_PRODUCTION=1 pnpm --filter @sambl/ui-docs test:e2e --workers=2
```
