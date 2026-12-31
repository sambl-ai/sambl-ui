---
name: create-product-component
description: Build a reusable product component from public Sambl UI parts and application behavior.
---

# Product component

Use this skill for a reusable product capability with typed props, behavior, and product meaning. A product component may compose several Sambl primitives and other product components. Put it in `src/components/<kebab-name>/`. A one-off page section can stay in its route.

Read `CONVENTION.md`, `STYLEGUIDE.md`, and the installed Sambl API. Inspect components with `pnpm sambl-ui-gen show <name> --json` before composing them. Import only public parts from `@sambl/ui` and icons from `@sambl/icons`. Keep route fetching and metadata in the route, while the product component owns reusable UI behavior.

Expose values, selection, and actions through typed props. Respect controlled values, read-only and disabled state, accessible labels, focus, and validation results supplied by the caller. Derive local presentation state from props when possible. Use an internal hook or model only when behavior justifies it. Keep the public surface in `<name>.tsx`, optional types in `<name>.types.ts`, and exports in `index.ts`.

The [controlled password field example](examples/password-field.tsx) shows a concrete composition with caller-owned value and visibility. The [controlled text field template](templates/controlled-text-field.tsx) is a smaller starting point. Adapt its public props to the product. Add focused tests for logic and interactions, then run the project manager's `lint`, `typecheck`, and `build` scripts.
