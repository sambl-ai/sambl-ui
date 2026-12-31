# Sambl UI agent instructions

This repository develops the Sambl React component library, project configuration integration, token contract, icons, application templates, documentation and Storybook. Package sources are in `packages/`. Examples and reference sites are in `apps/`.

## Before changing code

- Read `CONVENTION.md`, the relevant package's `package.json` and its local `tsconfig.json`. For build or TypeScript configuration, also read `packages/tsconfig/`.
- Use the pnpm version in the root `package.json`. Keep one `pnpm-lock.yaml` at the repository root. TypeScript uses strict ES2022 modules and Biome formats and lints the workspace.
- Read a matching skill in `.agents/skills/` before changing UI parts, product examples or interactions.

## Source and API

- Keep `packages/ui` domain-agnostic. Product behavior belongs in consuming applications or their product packages.
- Preserve `CONVENTION.md` dependency direction, public `index.ts` exports and explicit `internal/` boundaries. Check cycles with `pnpm check:circular`.
- Treat the generated `@sambl/ui/ui-code-api` manifest and React declarations as the public code API. A design layer does not automatically become a public part. Update the manifest, CLI examples, docs and Storybook when a public component changes.
- Avoid `any`, non-null assertions and parameter reassignment. Use `import type` for type-only imports and `import.meta.env` in Vite client code.
- Preserve accessible names, focus, keyboard behavior and native semantics. Add Playwright and `@axe-core/playwright` checks for interactive changes.
- Keep secrets out of Git. Commit `.env.example` files if a local setting needs documentation.

## Delivery

- Record the starting branch, commit and working tree status in each affected checkout. Work in a dedicated branch and separate worktree for independent changes. Preserve unrelated work.
- Run `pnpm exec biome check --write <file>` after each edited code or configuration file unless the repository hook already ran it.
- Add tests for meaningful behavior changes. Run focused tests, then `pnpm verify -- <changed files...>`. Use `pnpm verify:full` for dependency or build graph changes. Report tests, local commits and any remaining risks.
- Integrate verified commits into the target branch, confirm each is an ancestor of HEAD, and compare final status against the starting state. Do not push or publish without the user's request.
