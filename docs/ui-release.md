# Releasing Sambl packages to npm

The `Prepare and publish npm packages` GitHub Actions workflow is manual. Its default run verifies and packs the six packages, checks the npm registry, and uploads a seven-day artifact. It does not publish. The separate documentation workflow builds the docs and is not part of npm publication.

## Before starting a release

Select `main` and check that [Check packages](https://github.com/sambl-ai/sambl-ui/actions/workflows/checks.yml) succeeded on the commit you intend to release. If a documentation-only change skipped CI, run **Check packages** manually on that branch first. Wait for the latest run to succeed, then start [Prepare and publish npm packages](https://github.com/sambl-ai/sambl-ui/actions/workflows/publish.yml) with **Publish verified archives to npm** unchecked for a dry run.

Both dry runs and releases require the latest push or manual package check from the same repository, branch and exact commit SHA to have succeeded. A missing, pending, cancelled or failed result stops the workflow before packing. The publish job checks again before npm authentication, including after an environment approval or job retry. The workflow uses the built-in GitHub token with read access to Actions. No extra secret is needed for this check.

## Package versions and order

Commit the intended versions in each package manifest before starting the workflow. The six archives are published in dependency order: `@sambl/token-contract`, `@sambl/ui-config`, `@sambl/icons-generator`, `@sambl/ui`, `@sambl/icons`, then `@sambl/create-app`. The CLI template must reference the exact committed versions of its four direct Sambl dependencies: token-contract, ui-config, ui, and icons. It does not directly depend on icons-generator.

The workspace uses the [pnpm beforePacking hook](https://pnpm.io/10.x/pnpmfile#hooksbeforepackingpkg-pkg--promisepkg) to omit development dependencies from archives. This keeps the private TypeScript configuration local and prevents differences in dependency ordering from changing archive checksums on a retry. Runtime and peer dependencies remain intact.

The workflow packs each release candidate once from a clean checkout. It checks the manifest of each archive against its source under `packages/`, the repository URL, public access, MIT license, resolved dependencies, README and LICENSE. It also checks both starter manifests against the committed templates and their four pinned Sambl dependencies. Extra archives fail verification. **Check packages** exercises the private apps under `apps/`. Neither app nor the private TypeScript configuration ships to npm.

The [verification jobs](ui-audit.md#github-actions) check the same candidate in parallel. Each job validates the release plan against the commit and archive hashes. The CLI creates both single-app and monorepo projects from the packed Next.js and TanStack templates. After all jobs and coverage thresholds pass, `verified-npm-release` contains exactly the six tarballs and `release-plan.json`. Use this artifact for review. Intermediate build and coverage artifacts expire after one day.

The publish job checks the verified archives again before obtaining npm credentials. Published versions are immutable. A retry skips a version only when its npm registry integrity exactly matches the verified archive. A mismatched version stops the release.

The job checks all six packages before the first upload. It skips existing versions only when their SHA-512 integrity and dist-tag match the verified release. It submits the remaining archives one at a time in dependency order. Each successful npm CLI command allows the next upload to start. A failed command stops the release immediately. A package may briefly appear in the registry before one of its dependencies.

After the last upload, the job checks all newly submitted versions together. It requests each exact version and dist-tag directly and checks the [package document](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md) if the version endpoint returns 404. Each poll uses a fresh URL. The job verifies each archive's SHA-512 integrity and the selected tag, then retries only outstanding reads every five seconds for up to five minutes total. The publish job has a 15-minute limit including setup and uploads.

If verification times out after npm accepted an upload, the release may be partial. Check the published version and tag before retrying. Use **Re-run failed jobs** to reuse the verified archives on the same commit. If the release script changed, wait for **Check packages** on the updated commit and use **Run workflow** from `main` with the same versions and tag. Review any archive mismatch before proceeding.

For a coordinated stable release, set the same new version in all six package manifests and update the four `@sambl/*` dependencies in each of the Next.js and TanStack templates. Keep the default `latest` tag. If a retry detects a different or missing tag for an existing version, check that tag on npm before retrying. This workflow never moves an existing tag in order to skip a package.

For prerelease versions such as `0.1.0-beta.0`, select the `beta` or `next` dist-tag. The workflow rejects a prerelease with `latest`. The chosen tag applies to all six packages.

## First publication

> npm is [targeting February 28, 2027](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/) to retire direct publishing with tokens that bypass 2FA. The workflow's `bootstrap` option depends on that temporary capability. Check the current policy before using it. Once it is retired, have an authorized maintainer publish the verified archives interactively with 2FA in the order above to register any missing names, then configure OIDC. Regular OIDC releases do not use a token.

For new package names, start with a short-lived [npm granular access token](https://docs.npmjs.com/creating-and-viewing-access-tokens/). Create it shortly before the release from an npm account allowed to publish new packages in the Sambl organization. A descriptive token name is `sambl-ui-initial-publish`.

1. Under **Packages and scopes**, select **Read and write (publish and stage)**. Keep **Organizations** at **No access**. Leave the organization checkbox empty. If npm asks you to select an organization, switch the lower **Organizations → Permissions** menu back to **No access**. Package publishing uses the scope selected above that menu.
2. Choose **Only select packages and scopes** and select **@sambl**. This covers all six packages, including `@sambl/create-app`. Set expiration to the shortest practical period, such as one day.
3. For this unattended direct publish, select **Bypass two-factor authentication** if your organization permits it. Keep account 2FA enabled. Store the token only as a secret and revoke it after the first successful release.

In GitHub, open **sambl-ai/sambl-ui → Settings → Environments → npm**. Create the `npm` environment and add `NPM_BOOTSTRAP_TOKEN` as an environment secret. Restrict the environment to the `main` branch. Configure required reviewers if your GitHub plan supports them. No GitHub repository variables are required for npm. See the [documentation pipeline](docs-pipeline.md) for its optional site origin. If environment secrets are unavailable, a repository secret with the same name is also resolved by the workflow, but the `npm` environment remains part of the publish job.

Run the workflow from `main` with `publish` enabled, `confirmation` set to `PUBLISH`, the intended dist-tag, and `auth` set to `bootstrap`. A dry run first is recommended. The verification job has no npm publishing credentials. Only the gated publish job can read the token. Revoke and remove the bootstrap token as soon as all six packages exist. Create the trusted publishers close to the next release so their initial validation window stays open.

## Subsequent publications with OIDC

On npm, open the settings for **each** of the six packages and add a GitHub Actions trusted publisher with organization `sambl-ai`, repository `sambl-ui`, workflow file `publish.yml`, and environment `npm`. Under **Allowed actions**, explicitly enable **npm publish** for direct publication. The default permission to stage a release alone is insufficient. These identifiers must match exactly. npm requires a newly configured trusted publisher to make its first publish within two days of configuration. The workflow uses Node 26 and npm CLI 11.21.3 for [OIDC trusted publishing](https://docs.npmjs.com/trusted-publishers/) and [dist-tags](https://docs.npmjs.com/adding-dist-tags-to-packages/).

Run the workflow from `main` with `publish` enabled, `confirmation` set to `PUBLISH`, the intended dist-tag, and `auth` set to `oidc`. The publish job uses GitHub's `id-token: write` permission to authenticate without a long-lived npm token. Each package validates its trusted publisher on its first successful OIDC publication. Dry runs and skipped versions do not count.

## Before pressing Publish

1. Check the committed package versions, CLI template dependencies, changelog or release notes, and selected dist-tag.
2. Run the workflow once with its default `publish: false` and inspect the checks and uploaded `verified-npm-release` artifact.
3. Publish from `main` only after reviewing that result. GitHub's `npm` environment can provide an additional human approval gate.
4. Confirm all six versions and their dist-tags on npm after the workflow completes. Verify both starter projects from the published CLI when the release is public.

The workflow never bumps versions, creates a Git tag, pushes commits, or publishes documentation. A failed validation or audit blocks both the verified artifact and publication.
