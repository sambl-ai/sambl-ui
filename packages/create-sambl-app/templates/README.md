# Sambl application templates

`@sambl/create-sambl-app` installs a Next.js or TanStack Start application as a single project or as `apps/web` in a Turborepo workspace. Each template has `SamblProvider`, the framework integration for recipes and types, a responsive starter page, and framework-specific agent skills, a product brief, browser tests, and a Dockerfile.

| Template | Integration | Provider |
| --- | --- | --- |
| [Next.js App Router](./next/) | `withSamblUi()` in `next.config.mjs` | `src/providers.tsx` |
| [TanStack Start](./tanstack/) | `samblUi()` in `vite.config.ts` | `src/routes/__root.tsx` |

## Source layout

Edit [common](./common/) for shared components, tests, conventions, and agent profiles. The [next](./next/) and [tanstack](./tanstack/) directories own framework routes, integration files, and framework skills. These three directories are source layers. To run an app, scaffold their combined output.

Each target path must belong to one source layer. The CLI stores shared files once, renders the selected layout and framework instructions, and mirrors the resulting `.agents/skills/` into `.claude/skills/`. For a workspace, these directories exist only at the root. Stage new files before testing the local CLI because it packs tracked files only.

The TypeScript 7 templates target current package managers. Yarn 4.19 works with the native TypeScript package. Earlier Yarn releases such as 4.9.2 may try to patch the removed JavaScript compiler. The two patch ranges for Nitro and React Virtual let Yarn choose a stable patch that meets its default minimum release age. Keep the generated lockfile for reproducible builds.

## Create a project

```sh
pnpm create @sambl/sambl-app my-app --template next
pnpm create @sambl/sambl-app my-workspace --template tanstack --layout monorepo
```

TanStack Start, the single layout, and pnpm are the defaults. Run `pnpm dev` from the generated root. The starter page identifies the route, integration, and provider files you can edit. Use `pnpm lint`, `pnpm test`, `pnpm test:coverage`, `pnpm unused`, `pnpm typecheck`, and `pnpm build` to check the project. Coverage and unused-local checks are separate scripts.

Both templates contain English code, API, file, style, and commit conventions. Claude and Codex receive project instructions and matching skills. The product component skill includes a controlled example and a starting template. `docs/brief.md` and `project-intake` guide the first product decisions without creating a sample product. `test:e2e` checks the generated site with Playwright and axe. Git commit hooks can be enabled with `pnpm hooks:install`.

To connect your design, run `pnpm sambl-ui-config init ./project-contract.json` from the application directory. In a monorepo this is `apps/web`. The integration refreshes generated configuration, recipes, and declarations in development and builds.

The CLI also supports `--package-manager npm|yarn|bun`, `--no-install`, and `--packs <directory>` for local Sambl packages. Run `pnpm create @sambl/sambl-app --help` for the complete option list.
