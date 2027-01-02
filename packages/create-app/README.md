# @sambl/create-app

Create a React 19 app with Sambl UI. In an interactive terminal, run the wizard with the name of a new directory.

```sh
pnpm dlx @sambl/create-app@latest my-app
```

1. Choose **Single repo** (default) or **Monorepo**.
2. Choose **TanStack Start** (default) or **Next.js**.

Use the arrow keys and Enter. Press Enter twice to accept both defaults. Esc or Ctrl+C cancels before any files are created. An explicit `--layout` or `--template` skips that question.

## Automation and help

`--silent` skips all questions and keeps your flags. Missing choices use the same defaults in CI or when input or output is redirected. Dependencies are still installed unless you pass `--no-install`.

```sh
pnpm dlx @sambl/create-app@latest --help
pnpm dlx @sambl/create-app@latest my-app --silent
pnpm create @sambl/app my-workspace --layout monorepo --template next --no-install
```

| Argument | Effect |
|---|---|
| `[project-name]` | New directory, default `my-sambl-app` |
| `--layout single\|monorepo` | Application at the root or in a Turborepo workspace |
| `--template tanstack\|next` | TanStack Start or Next.js App Router |
| `--package-manager <name>` | pnpm (default), npm, yarn or bun |
| `--silent` | Use supplied choices and defaults without prompting |
| `--no-install` | Write the project files and skip dependency installation |
| `--packs <directory>` | Use a local Sambl release directory containing archives and `manifest.json` |
| `-h`, `--help` | Print usage, options and examples, then exit |
| `-v`, `--version` | Print the installer version, then exit |

## Other package managers

```sh
npx @sambl/create-app my-app --template next --package-manager npm
yarn create @sambl/app my-app --template tanstack --package-manager yarn
bunx @sambl/create-app my-app --template next --package-manager bun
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

In the application directory, read `docs/brief.md` and run the `project-intake` skill when shaping a new product. Record the first user flow, decisions and observable acceptance criteria in `docs/product.md` using `docs/product.template.md`. For a concrete example, ask the agent to model a festival check-in, find `Input.ClearTrigger`, inspect `input` and generate a masked field. Confirm that the same ticket cannot be admitted twice. The optional Git checks are enabled with `pnpm hooks:install`. To build a container after installing dependencies, run `docker build -t sambl-app .` from the generated repository root.
