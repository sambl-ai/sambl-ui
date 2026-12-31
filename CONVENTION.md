# Code Convention

This convention describes organization rules that can be used across projects and stacks.

## 1) Repository Shapes

### A) Single-app
```text
├── src/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── ui/
│   ├── lib/
│   ├── types/
│   └── utils/
├── tooling/
├── package.json
└── Dockerfile
```

### B) Turborepo / Multi-package
```text
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── src/
│   │   └── public/
│   └── docs/
├── packages/
│   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── types/
│   │   ├── utils/
│   │   └── provider/
│   ├── hooks/
│   ├── ui/
│   ├── lib/
│   ├── tsconfig/
│   ├── types/
│   └── utils/
├── tooling/
├── turbo.json
├── package.json
└── Dockerfile
```

Notes:
- In `apps/` live app-specific features, routing, providers, integrations.
- In `packages/` live reusable code with minimal knowledge about a specific app.

## 2) Layers and Boundaries

We use a pragmatic layering approach.

### Agnostic (portable) layers
- `ui` — UI primitives, no business/domain logic
- `lib` — self-contained modules, infrastructure abstractions, wrappers
- `types` — shared contracts and model types
- `hooks` — only if reusable across modules/apps (cross-component)

### Product-aware layers
- `components` — feature-level components (domain-aware), scenario composition
- `utils` — project/package specific helpers, may know domain model
- `app` — top-level composition, routing, providers, wiring

### Allowed dependency direction
- `ui` -> `ui`, `types`, `lib`
- `lib` -> `lib`, `types`
- `types` -> none (should not import runtime code)
- `hooks` (shared) -> `lib`, `types` (and optionally `ui` when strictly UI-related)
- `utils` -> `types`, `lib` (and app/component as needed, but avoid cycles)
- `components` -> `ui`, `hooks`, `utils`, `lib`, `types`
- `app` -> can import everything, but is NOT imported by lower layers

### Forbidden examples
- `ui -> components`
- `lib -> components`
- `packages/* -> apps/*`
- cycles anywhere

## 3) Public API & Barrels

- Each layer exports its public API via a root `index.ts`.
- Each component/module exports its public API via `index.ts`.
- Avoid deep imports that bypass intended public APIs, unless the target is explicitly `internal/`.

Example root index:
- `export * from './components'`
- `export * from './ui'`
- `export * from './utils'`
- `export * from './lib'`
- `export * from './hooks'`
- `export type * from './types'`

## 4) Naming

- Folders/files: **kebab-case** everywhere
- Exceptions: tool-specific filenames required by third-party tools (e.g. `vite.config.ts`, `next.config.js`)
- Tests:
  - Unit/Component: `__tests__/*.test.ts(x)` (adjacent to source)
  - Integration: `__tests__/*.int.test.ts` (adjacent to module)
  - E2E: `e2e/*.spec.ts` (project root)

## 5) Component/module folder structure

Component folders must use the following structure:

`components/<component-name>/` — `kebab-case`

Base files:

- `<component-name>.tsx` — main component implementation and public entry for the component
- `<component-name>.types.ts` — public component types
- `internal/*` — internal implementation details (not exported)
- `index.ts` — public re-export

Allowed optional component files:

- `<component-name>.hooks.ts` — component-specific hooks
- `<component-name>.context.tsx` — component context/provider
- `<component-name>.constants.ts` — component constants
- `<component-name>.utils.ts` — component utilities
- `<component-name>.config.ts` — component configuration
- `<component-name>.model.ts` — component state/model logic
- `<component-name>.schema.ts` — validation or data schema
- `<component-name>.styles.ts` — style definitions, variants, or style helpers
- `<component-name>.variants.ts` — explicit variant definitions when they are large enough to justify separation

Dot-notation is allowed only for clear, predefined file roles:

- `user-profile.types.ts`
- `user-profile.context.tsx`
- `user-profile.hooks.ts`
- `user-profile.styles.ts`
- `user-profile.variants.ts`
- `user-profile.schema.ts`

Do not create arbitrary component-local files with ad-hoc suffixes or unclear roles, such as:

- `<component-name>.temp.ts`
- `<component-name>.misc.ts`
- `<component-name>.stuff.ts`
- `<component-name>.helpers2.ts`
- `<component-name>.logic-new.ts`
- `<component-name>.old.ts`
- `<component-name>.backup.ts`
- `<component-name>.draft.ts`
- `<component-name>.copy.ts`

The goal is to keep component folders predictable. Prefer the approved suffixes above. If a new suffix is needed, it must either follow an existing project-wide convention or be explicitly required by the task.

Do not split files just for the sake of splitting. Start with the base files, then introduce optional files only when they improve readability, ownership, or reuse.

Tests, stories, fixtures, mocks, and documentation files are outside of this component/module structure unless explicitly requested. When they are needed, follow the existing project convention for those file types.

## 6) Hooks

- Cross-component/shared hooks go into `hooks/`.
- Component-scoped hooks live near their component in the same folder.

## 7) Utils vs Lib

- `utils/`: small project-specific helpers that know about domain types/constants.
- `lib/`: self-contained portable modules/wrappers; easy to reuse across projects.

If a util grows into a portable module, migrate it to `lib/` or a dedicated package.

## 8) TypeScript configuration

Base invariants:
- strict mode enabled
- ES2022 baseline
- bundler module resolution
- isolated modules
- no emit

Each app or package should own its local `tsconfig.json` as the entrypoint for that workspace.
Local configs may extend shared bases from a dedicated workspace package such as `packages/tsconfig/`
via package subpaths like `@sambl/tsconfig/tsconfig.base.json`.

## 9) Compatibility baseline

Default baseline is ES2022. If the project defines additional target constraints (e.g. browserslist),
code must comply with those constraints. Use polyfills only when necessary and justified.
