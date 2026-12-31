---
name: create-product-component
description: Compose a reusable product feature from public Sambl UI parts and typed caller-controlled props.
---

# Product component

Use this skill for a reusable component with product behavior or domain data. Build it in the consuming application's `components/<kebab-name>/` or a product package. Keep it outside `packages/ui/src/components/`, which holds domain-agnostic UI components. Follow that project's conventions for source placement, tests and exports.

Inspect the public Sambl API with `pnpm sambl-ui-gen show <name> --json` and generate an example with `pnpm sambl-ui-gen code <name>`. Within this repository use `pnpm -s ui:gen`. Import public components from `@sambl/ui` and icons from `@sambl/icons/mono` or `@sambl/icons/color`. Keep route loading and navigation in the application unless they belong to the reusable feature's own contract.

Define props for the caller's data, selected value, changes, disabled state and errors as applicable. Use internal state for presentation such as an open tooltip. Use a discriminated union if the caller can choose either a preset or fully custom appearance. Compose semantic elements and public Sambl parts so keyboard controls, focus, labels and handlers remain usable.

The [selectable cell template](templates/selectable-cell.tsx.template) gives the component a typed public entry. The [backup destination example](examples/backup-destination-cell.tsx) shows a product preset and caller-controlled selection. Export through `index.ts`. Add a focused interaction test that verifies the caller callback and disabled state with the application's test tools.
