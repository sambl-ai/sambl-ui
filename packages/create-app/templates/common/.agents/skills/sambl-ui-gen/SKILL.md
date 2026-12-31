---
name: sambl-ui-gen
description: Inspect public Sambl parts, generate a JSX example, or import a supplied project design.
---

# Sambl UI in {{framework}}

Run these commands from the application directory. Narrow the catalog by name, inspect the selected component’s inputs and public parts, then generate an example.

```sh
pnpm sambl-ui-gen list --query button
pnpm sambl-ui-gen show button --json
pnpm sambl-ui-gen code button --size 500
pnpm sambl-ui-gen code link --input router={{template}}
```

Import the parent component from `@sambl/ui` and glyphs from `@sambl/icons`. Use `Link` directly. The [route skill](../create-route-screen/SKILL.md) shows how to preserve framework navigation with `asChild`. Wire the caller’s state and events into the composition, including disabled, loading and error states where relevant.

The default design works immediately. If the owner provides a contract, run `pnpm sambl-ui-config init ./project-contract.json` and inspect the changed project files. Keep the existing provider and framework integration. Development and builds regenerate the selected recipes and declarations.

Check the composition with `pnpm typecheck` and test keyboard behavior in the rendered page.
