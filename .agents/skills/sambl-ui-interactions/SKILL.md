---
name: sambl-ui-interactions
description: Verify focus, keyboard controls, accessibility and state in Sambl UI components and examples.
---

# Sambl UI interactions

Inspect the component's current public API with `pnpm -s ui:gen show <name> --json`. In a consuming project use `pnpm sambl-ui-gen show <name> --json`. Check its React implementation under `packages/ui/src/components/<name>/`, then choose controlled or uncontrolled props according to that component's declarations. Contract state selectors are visual styles driven by native or Ark UI state.

Preserve native events, focus, disabled semantics, accessible labels and keyboard behavior. For Input, InlineInput and Textarea, the editor lives inside Root. Put the value, ref, mask and native input callbacks on Root. The optional mask hint is visual, so provide a label or description that communicates the expected format independently of the hint.

Use focused unit tests adjacent to changed code. For browser behavior use Playwright tests with `@axe-core/playwright` in `apps/ui-docs/e2e/` or `apps/ui-storybook/e2e/`. Cover typing, pasting, clearing, tab order and screen reader names where applicable. See the [CLI guide](../../../docs/ui-code-cli.md) for composition commands and the [UI guide](../../../docs/ui-kit.md) for examples.
