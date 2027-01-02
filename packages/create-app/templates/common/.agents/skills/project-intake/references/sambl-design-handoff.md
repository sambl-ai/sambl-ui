# From design evidence to a working flow

Start from the app's existing contract and configuration or the default Sambl design. Record the source in `docs/product.md`. Use Figma only when authorized and keep the selected revision with the brief. If it is unavailable, continue with the agreed design and mark any visual comparison pending.

## Inspect the public API

For [festival check-in](../examples/festival-check-in.md), the agent needs a masked ticket field. With Sambl MCP connected, inspect `result.ok` and `result.diagnostics` before using `result.data`. The tools return guidance and snippets. The agent edits the application.

| MCP call | What the agent uses | Local CLI equivalent |
| --- | --- | --- |
| `search_ui_code({"query":"Input.ClearTrigger"})` | The owning component is `input`. | `pnpm sambl-ui-gen list --query Input.ClearTrigger --json` |
| `get_ui_code_context({"component":"input","sections":["parts","props"]})` | Check `api.parts`, `publicProps.showMask` and the available examples. | `pnpm sambl-ui-gen show input --json` |
| `generate_ui_code({"component":"input","selection":{"inputs":{"example":"masked"},"props":{"showMask":"true"}}})` | Inspect `code`, the resolved `selection` and imports in `runtime.components`. | `pnpm sambl-ui-gen code input --input example=masked --prop showMask=true --json` |

Run the CLI from the app directory to check the installed version or work without MCP. For a custom design, add `--contract sambl.contract.json` to these commands. Use the same approved model for MCP only when sharing it is allowed. Resolve differences against the installed package before editing.

## Apply the result

Keep the {{framework}} integration and provider. Move the example's value into the desk's state, wire `onValueChange` to reset stale matches and supply the ticket label. Preserve the `AA-9999` placeholder. Implement lookup and admission rules in product code. Use only public exports from `@sambl/ui` and `@sambl/icons`.

Run `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm test:e2e` from the repository root. Check the acceptance rows in the browser, including the keyboard path. Record actual outcomes and any untested cases.

## Optional project contract

The default design needs no setup. To start a new editable contract, `prepare_ui_project({"action":"create"})` returns an in-memory candidate revision and a suggested command. In the app directory, run `pnpm sambl-ui-gen project create --out contract.json` only with a fresh destination. Compare the revision from `pnpm sambl-ui-gen project validate --contract contract.json --json` with `result.data.revision` before importing.

For a new project design, run `pnpm sambl-ui-config init ./contract.json` using the approved file. Review the resulting `sambl.contract.json` and `sambl.config.json` before committing them. Preserve existing local edits. The framework integration regenerates runtime files, types and CSS during development and builds.
