---
name: create-component
description: Compose reusable presentation in src/components with public Sambl parts and caller-provided content.
---

# Presentation component

Use the [section heading example](examples/section-heading.tsx) for a reusable layout with caller-provided content. For domain behavior or controlled product state, follow [create-product-component](../create-product-component/SKILL.md).

1. Review existing compositions in `src/components/`. Use `pnpm sambl-ui-gen list --query <term>` and `pnpm sambl-ui-gen show <name> --json` to inspect the available public parts.
2. Compose `@sambl/ui` parts with typed props and slots. Prefer core style props for layout and spacing. Use icons from `@sambl/icons` and preserve accessible names.
3. Put the implementation and public props in `src/components/<name>/`. Export them from its `index.ts`. Keep route loading, navigation policy and metadata in the route.
4. Check the rendered heading structure and keyboard order. Add tests under `__tests__/` for behavior, then run `pnpm typecheck` and `pnpm build`.
