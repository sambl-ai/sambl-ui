# @sambl/create-sambl-app

Create a React 19 application with Sambl UI. Choose Next.js or TanStack Start, then choose a single application or a Turborepo workspace. The app includes SamblProvider, project design integration, type generation, icons, a product brief, browser tests, Docker support and framework-specific agent skills.

```sh
pnpm create @sambl/sambl-app my-app --template next
pnpm create @sambl/sambl-app my-workspace --template tanstack --layout monorepo
```

TanStack Start, the single layout and pnpm are defaults. The CLI installs dependencies unless you pass `--no-install`. The available package managers are pnpm, npm, Yarn and Bun.

```sh
npx @sambl/create-sambl-app my-app --template next --package-manager npm
yarn create @sambl/sambl-app my-app --template tanstack --package-manager yarn
bunx @sambl/create-sambl-app my-app --template next --package-manager bun
```

| Layout | Application | Run from the project root |
|---|---|---|
| `single` | Project root | `pnpm dev`, `pnpm lint`, `pnpm test`, `pnpm test:coverage`, `pnpm unused`, `pnpm typecheck`, `pnpm build` |
| `monorepo` | `apps/web` | The same scripts through Turborepo |

The monorepo has a root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `biome.json`, and `AGENTS.md`. The app retains the same Next.js or TanStack setup as the single layout. The root owns the agent profiles, skills, Git hooks, Dockerfile, and convention documents. Run `sambl-ui-gen` and `sambl-ui-config` inside `apps/web` because they read the application's installed contract and dependencies.

The project root gets a `.gitignore`. Next.js projects have a `.mcp.json` at the project root. Yarn projects use `nodeLinker: node-modules` so Next.js can find packages in a Turborepo. The installer carries the full template, including other hidden files and binary assets.

## What you get

Both frameworks open on a responsive Sambl welcome page with the commands and file paths for your first edit. The welcome component lives in `src/components/starter-home/`. Replace it as your product takes shape. The Next.js App Router uses `src/app/`, and TanStack Start uses `src/routes/`. It uses `@sambl/ui` and `@sambl/icons/mono` and needs no extra dependencies.

The installer also includes a default design, `SamblProvider`, framework integration, a favicon, Biome, focused unit and browser tests with axe, coverage, English conventions, an intake brief, a Dockerfile, and framework-specific agent instructions for Claude and Codex. The integration generates the runtime configuration, CSS recipes, and types during development and builds.

```sh
cd my-app
pnpm dev
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm test:a11y
pnpm test:agents
pnpm unused
pnpm typecheck
pnpm build
```

To import your own design contract, run `pnpm sambl-ui-config init ./project-contract.json` from the app directory. For a monorepo, that is `apps/web`.

In the application directory, read `docs/brief.md` and run the `project-intake` skill when shaping a new product. The brief records decisions in `docs/product.md`. The optional Git checks are enabled with `pnpm hooks:install`. To build a container after installing dependencies, run `docker build -t sambl-app .` from the generated repository root.
