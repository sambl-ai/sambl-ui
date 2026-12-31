# Sambl with {{framework}}

Use Node.js 26 LTS and the package manager pinned in `package.json`. The CLI installs the dependencies unless you choose `--no-install`. In a fresh clone, run `pnpm install` at the repository root.

<!-- single -->
Run `pnpm dev` here and open [localhost:3000](http://localhost:3000). Application paths below start at this directory.
<!-- /single -->
<!-- monorepo -->
Run `pnpm dev` at the workspace root and open [localhost:3000](http://localhost:3000). Turborepo forwards the scripts to this app. Run Sambl CLI commands in `apps/web`. Application paths below start there.
<!-- /monorepo -->

## First edit

<!-- next -->
Open `src/app/page.tsx` and replace the welcome screen. Keep the root layout in `src/app/layout.tsx` and its client provider in `src/providers.tsx`. The `withSamblUi()` integration in `next.config.mjs` generates `src/sambl-config.ts` and `src/sambl.d.ts` during development and builds.

The project’s `.mcp.json` connects the [Next.js development tools](https://nextjs.org/docs/app/guides/mcp) to the running app.
<!-- /next -->
<!-- tanstack -->
Open `src/routes/index.tsx` and replace the welcome screen. Keep `SamblProvider` in `src/routes/__root.tsx`. The `samblUi()` integration in `vite.config.ts` selects recipes, refreshes `src/sambl.d.ts`, and supplies the config imported from `@sambl/ui-config/web`. Edit source routes and let the router generate `src/routeTree.gen.ts`.

Nitro packages the server and static assets in `.output` for deployment. Run `pnpm start` after building to serve that output locally.
<!-- /tanstack -->

The starter component lives in `src/components/starter-home/`. Keep reusable code in `src/lib/`, project helpers in `src/utils/`, shared types in `src/types/`, and styles in `src/styles/`.

## Sambl design

The default design is ready to use. Inspect a public component with `pnpm sambl-ui-gen show button`. If you have a project contract, import it once from this app and commit `sambl.contract.json` and `sambl.config.json`. Generated runtime files stay out of Git.

```sh
pnpm sambl-ui-config init ./project-contract.json
```

## Project conventions and agents

Read `AGENTS.md` and the repository’s `CONVENTION.md`, `API_CONVENTION.md`, `STYLEGUIDE.md`, and `COMMIT_CONVENTION.md`. Use `docs/brief.md` and the `project-intake` skill to record product choices in `docs/product.md`.

The repository root contains `.agents/skills/`, the matching `.claude/skills/`, and Codex profiles for exploration, implementation, QA, and independent review under `.codex/agents/`. The product component skill includes a controlled password field example. Keep matching skills and resources in sync when editing them.

## Verify

Run the following commands from the repository root. Install Chromium once from the application directory with `pnpm playwright install chromium`.

```sh
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm test:a11y
pnpm test:agents
pnpm unused
pnpm typecheck
pnpm build
pnpm start
```

Coverage measures application TypeScript, including route files, and requires 85% for lines, statements, branches, and functions. Test files, declaration files, and generated Sambl and router files are excluded. `unused` checks TypeScript locals and parameters separately. It cannot detect orphaned files.

Playwright builds and starts the production app on port 3117. Set `E2E_PORT` to change it. The browser tests cover navigation, keyboard focus and server rendering. `test:a11y` runs the axe checks.

## Git hooks and Docker

Run `pnpm hooks:install` in the generated Git repository to enable staged Biome and commit-message checks. Existing custom hooks are preserved.

After installing dependencies and generating a lockfile, build and run the container at the repository root. The runtime serves the production output as an unprivileged user.

```sh
docker build -t sambl-app .
docker run --rm -p 3000:3000 sambl-app
```
