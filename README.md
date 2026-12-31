# Sambl UI

React components, design tokens, icons and tools for building web applications with a shared design system.

| Package                                            | Use it to                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------- |
| [@sambl/ui](packages/ui)                           | Compose accessible React components and manage interaction                |
| [@sambl/ui-config](packages/ui-config)             | Compile project tokens, generate types and integrate with Vite or Next.js |
| [@sambl/token-contract](packages/token-contract)   | Validate design data and generate component examples                      |
| [@sambl/icons](packages/icons)                     | Use the default monochrome and color icon collections                     |
| [@sambl/icons-generator](packages/icons-generator) | Turn a project's SVG files into typed React icons                         |
| [@sambl/create-sambl-app](packages/create-sambl-app) | Start a Next.js or TanStack Start app, standalone or in Turborepo         |

## Develop locally

Use Node.js 26 LTS and pnpm 10.28.2. Start with a clean checkout.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm ui:docs
```

Open [Sambl UI Docs](http://127.0.0.1:6029/) or run `pnpm ui:storybook` to work on individual examples. See the [UI guide](docs/ui-kit.md) and the [CLI reference](docs/ui-code-cli.md).

## Verify a change

```sh
pnpm verify:full
pnpm test:agents
pnpm ui:coverage
pnpm ui:unused
pnpm ui:pack
```

The [release guide](docs/ui-release.md) explains how to inspect local archives and run the manual npm workflow. The [documentation pipeline](docs/docs-pipeline.md) tests the prerendered site and saves its static files. See [skill ownership](docs/ui-skills.md) for the repository and generated applications.
