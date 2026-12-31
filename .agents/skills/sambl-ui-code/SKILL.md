---
name: sambl-ui-code
description: Query the generated Sambl UI public API before composing or changing React components.
---

# Sambl UI code

Use the generated API manifest and the contract CLI to select public parts and props. The design contract supplies tokens, recipes, dimensions and state selectors. The React declarations supply the public component API. Figma service layers do not automatically become React parts.

From this repository, build the artifacts when they are absent and inspect a component before using it.

```sh
pnpm exec turbo run build --filter=@sambl/ui...
pnpm -s ui:gen list --query input --json
pnpm -s ui:gen show input --json
pnpm -s ui:gen code input --input example=masked --json
```

In a consuming app, install `@sambl/ui` and `@sambl/token-contract`, then call `pnpm sambl-ui-gen`. Use `show <name> --json` to read `data.publicParts`, `data.optionalParts`, `publicProps`, `partProps`, available sizes and dimensions. Use `code <name>` with `--size`, `--set`, `--prop`, `--part`, `--part-prop` and `--input` only when those options apply to the selected component. Pass `--contract` for a project contract or `--reference` for a generated reference snapshot. See the [CLI guide](../../../docs/ui-code-cli.md) for validated examples and the request schema.

For Input, InlineInput and Textarea, place native editor props on `Root`. Their public parts are `Root`, `AddonStart`, `AddonEnd` and `ClearTrigger`. `Placeholder`, `Value`, `Cursor`, `Mask`, `Icon` and `Content` are design layers rather than React parts. `Field.Control` remains part of Field composition. A string mask accepts `9` for a digit, `A` for a letter and `*` for either. Set `showMask` on Root when a visible remaining-pattern hint helps the user. Give the editor a label and an informative placeholder or description for its expected format.

For Vite applications, add `samblUi()` from `@sambl/ui-config/vite` to `vite.config.ts`, then pass the generated web config into `SamblProvider`. For Next.js, wrap `next.config.mjs` with `withSamblUi()` from `@sambl/ui-config/next` and use the generated config in a client provider. The integrations discover the project contract, refresh the types and select used recipes. See the [integration guide](../../../docs/ui-config-integration.md) and [Next.js guide](../../../docs/ui-config-next.md). A custom project can initialize from a design JSON or ZIP with `pnpm sambl-ui-config init <file>`.

The CLI's generated JSX is an example. Connect application state, callbacks, navigation and accessible names using the actual public API. Contract state selectors describe the visual result of interaction.
