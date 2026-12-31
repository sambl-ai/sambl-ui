---
name: create-ui-primitive
description: Add or change a domain-agnostic primitive inside the public @sambl/ui package.
---

# Sambl UI primitive

Use this skill only when maintaining `packages/ui/src/components/`. A product composition belongs in a consuming app and can use `create-product-component`.

Before editing, read `CONVENTION.md`, the component's own `index.ts`, and adjacent implementations. [Badge](../../../packages/ui/src/components/badge/badge.tsx) shows a recipe-backed compound component. [Input](../../../packages/ui/src/components/input/input.tsx) shows native editing with four public parts. [Checkbox](../../../packages/ui/src/components/checkbox/checkbox.tsx) shows a primitive that delegates interaction to Ark UI. These files are the current patterns, so check the latest API before copying a shape.

Create `packages/ui/src/components/<kebab-name>/` with a component implementation, an adjacent types file when public types need names, an `index.ts` barrel, and focused `__tests__/*.test.tsx`. Use the helpers in `packages/ui/src/system/recipe-parts.tsx` to bind public parts to the compiled recipe. Do not copy a static color or size into a component. Put new contract dimensions, parts or tokens in the contract and compiler, then regenerate the default recipes with `pnpm --filter @sambl/ui generate:default`. Map design-only layers to native CSS or private implementation when they do not provide a user-facing part.

Export only supported public parts through the component's `index.ts`, `packages/ui/src/components/index.ts` and `packages/ui/src/index.ts`. Update the generated public API manifest with `pnpm --filter @sambl/ui generate:ui-code-api` and check that `pnpm -s ui:gen show <name> --json` returns the intended parts. Add a Storybook example in `apps/ui-storybook/src/stories/` and a documentation example or generation rule when the component belongs in the public kit. Use public imports in examples.

Run Biome for each edited source file. Run the component's unit tests, `pnpm --filter @sambl/ui typecheck`, `pnpm check:circular` and the affected browser tests. Test keyboard input, focus, labels and disabled behavior with Playwright and `@axe-core/playwright` when adding interactive behavior. Finish with `pnpm verify -- <changed files...>`.
