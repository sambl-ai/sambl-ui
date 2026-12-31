# UI source and coverage audits

Run these commands from the Sambl workspace root.

```sh
pnpm ui:coverage
pnpm ui:coverage:review
pnpm ui:unused
```

`ui:coverage` measures exercised lines with Vitest and V8, then checks the 85% minimum for each of the five published libraries. `ui:coverage:review` reads those reports and lists the largest testing gaps. It needs a completed coverage run. Zero exercised lines indicate a testing gap. Check reachability separately before deciding to delete a file.

The coverage source mask is `src/**/*.{ts,tsx}`. JSON, SVG, images, fonts, and other assets
never enter this measurement. Tests, compiler output under `src/generated/`, declaration
files, and pure `*.types.ts` modules are excluded by glob masks. The generated UI output
includes runtime recipes and style-system code. Its source generators are covered by the
`ui-config` and `token-contract` suites. Generated icon components under `src/icons/` remain
in the measurement because they execute in applications. CLI source is also included. Its
zero-coverage modules are visible in `ui:coverage:review` and still count toward the 85%
gate. Coverage cannot establish whether an asset or a source module is unused.

`ui:unused` does not read coverage reports. It builds a source import graph with dependency-cruiser for the five libraries and `@sambl/create-app`. It starts from each package's tsdown entries, manifest exports, bin commands, and build or generator scripts. The graph includes re-exports, type-only edges and resolvable dynamic imports. The command also runs TypeScript with `--noUnusedLocals` and `--noUnusedParameters` in the five TypeScript libraries. A missing declared entry or an unresolved local source import fails the command. It reports unreachable tracked source files for review without deleting them.

## GitHub Actions

**Check packages** runs on code, tooling, configuration and agent changes in pull requests and on `main`. It checks the dependency audit, formatting, agent instructions and release tooling, then shares the built libraries with six parallel jobs. Three groups run TypeScript and three run tests, including the CLI and the Vite integration. The type checks also cover circular imports. The app and tooling job builds Storybook after the tests pass. Changes confined to release notes or the root README skip these checks. Use **Run workflow** to check any branch manually.

**Full audit** runs on Mondays at 03:23 UTC and on manual dispatch. It measures library and CLI coverage, scans unused code, runs the dependency audit, exercises packed packages and builds Storybook. Neither the scheduled audit nor the push workflows have publication credentials.

**Prepare and publish npm packages** requires a successful **Check packages** run for the exact release commit and branch. It relies on that run for Docs and Storybook type checks, tests and the Storybook build. The release workflow checks dependencies, lint and tooling, then shares the compiled libraries and six candidate archives within that run. Eight parallel jobs cover package types, unused code, tests with coverage, packed consumers and both starter frameworks. Each library's type check also checks unused declarations. Only the six packages listed in [the release plan](../tooling/scripts/release-plan.mjs) are eligible for publication.

The release workflow disables dependency and build caches. It checks the CLI thresholds in the CLI job and collects the five library coverage summaries for the 85% gate. Any missing report fails verification. See [the release guide](ui-release.md) for artifacts and publishing.

## Starter checks

Run `pnpm --filter @sambl/create-app test:coverage` to measure the executable CLI
under `bin/` and `src/` with the Node test runner. Lines, branches, and functions
each have an 85% threshold. The template files are inputs to this program. Run
`pnpm --filter @sambl/create-app test:pack` to verify the files shipped to consumers.

Run `pnpm test:coverage` in each generated application or at its Turborepo root.
Vitest checks lines, statements, branches, and functions separately at 85%. The
source mask includes the components, providers, router, and routes under `src/`.
Tests, declaration files, and generated route trees and Sambl configs are excluded.
The Playwright suite runs separately with `pnpm test:e2e`.

The unused-code report lists the current counts for each library and the CLI. It checks template assets separately from executable modules.

## Reviewing a candidate

Check the candidate's public subpath, bin and build scripts, generated imports, computed paths, and consumers outside this repository. A static graph cannot prove that a file loaded by a computed path or external tooling is unused. TypeScript's unused-local check catches internal declarations, while exported symbols require a consumer review. Run the relevant pack and consumer tests before removing an export or file. Keep the audit command as a report until that review is complete.
