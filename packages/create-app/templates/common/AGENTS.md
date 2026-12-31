# {{framework}} application

<!-- single -->
Use the repository root for commands and application paths.
<!-- /single -->
<!-- monorepo -->
Run workspace scripts from the repository root. Application paths start in `apps/web`. Run Sambl commands there. The repository root owns the conventions, Git hooks, and agent settings.
<!-- /monorepo -->

Read the relevant convention documents and the scripts and versions in `package.json`. Use the selected package manager and existing lockfile. When planning a new product, use `project-intake` and `docs/brief.md` to record confirmed choices in `docs/product.md`. Preserve earlier decisions.

## Implementation

<!-- next -->
- Reserve `src/app/` for Next.js route files, layouts and route metadata. Keep data loading and metadata on the server. Move interactive behavior to a small client component.
- `next.config.mjs` calls `withSamblUi()`. The root layout uses the client provider in `src/providers.tsx`. Keep generated `src/sambl-config.ts` and `src/sambl.d.ts` out of Git.
<!-- /next -->
<!-- tanstack -->
- Reserve `src/routes/` for file routes, typed navigation, loaders, search validation, and route metadata. Keep `HeadContent` and `Scripts` in the root document.
- `vite.config.ts` calls `samblUi()`. The root route supplies `SamblProvider`. Keep generated `src/routeTree.gen.ts` and `src/sambl.d.ts` out of Git.
<!-- /tanstack -->
- Compose public `@sambl/ui` parts in `src/components/` and use `@sambl/icons`. Inspect available components with `pnpm sambl-ui-gen list` and `pnpm sambl-ui-gen show <name> --json`. Import a supplied project design with `pnpm sambl-ui-config init ./project-contract.json`.
- Keep API domains in `src/lib/api/`. Export public component and domain APIs through a nearby `index.ts`. Keep credentials and local environment files out of Git.
- Use `create-component` for reusable presentation, `create-product-component` for caller-controlled product UI and `create-feature` for flows across layers. Consult `create-route-screen` and `seo` for framework-specific examples.

## Verification

Test meaningful behavior with Vitest. Use Playwright and axe in `e2e/` for browser interaction and accessibility. Start with a focused check, then run `pnpm lint`, `pnpm typecheck`, `pnpm test:coverage`, and `pnpm build`. Run `pnpm test:e2e` after changes to navigation, markup, or interactions. Run `pnpm test:agents` after changing agent files.

For delegated work, give each worker a specific scope. Use the explorer for tracing, QA for observable scenarios, and the reviewer with the `independent-review` skill for a separate check of the completed diff.
