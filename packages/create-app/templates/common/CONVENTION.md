# Code and file conventions

## Ownership

Paths start in the application directory. Routes own navigation, loading, metadata, and composition. Keep reusable source outside the route directory.

| Directory | Responsibility |
| --- | --- |
<!-- next -->
| `src/app/` | Next.js App Router pages, layouts, metadata, and route boundaries |
<!-- /next -->
<!-- tanstack -->
| `src/routes/` | TanStack file routes, loaders, search validation, and route head definitions |
<!-- /tanstack -->
| `src/components/` | Reusable presentation and product components built from public Sambl parts |
| `src/lib/` | Portable integrations, API clients, and infrastructure |
| `src/utils/` | Project-specific helpers |
| `src/types/` | Shared type contracts without runtime imports |
| `src/styles/` | Shared application CSS |

Keep imports flowing from routes to components to utilities, libraries, and types. A component can compose other components. Shared libraries must stay independent of routes and product UI. Prefer public `@sambl/ui` components and `@sambl/icons` glyphs.

## Names and public APIs

Use kebab-case except for framework-required names. Put each reusable component in `src/components/<name>/` with `<name>.tsx`, `<name>.types.ts` for public props and an `index.ts` public barrel. Add hooks and models for logic that the component owns. Put implementation details in an `internal/` folder.

Use strict TypeScript and ES2022. Prefer `unknown` with validation at input boundaries. Avoid non-null assertions and parameter reassignment. Import types with `import type`. Keep client-only code out of server modules.

## Verification

Keep unit tests under an adjacent `__tests__/` folder and browser tests in `e2e/`. Check keyboard focus, accessible names, form labels, and narrow layouts for interactive components. Use the lint, typecheck, coverage, and build scripts in `package.json`.
