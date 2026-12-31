# Sambl design handoff

The application starts with the published default web design. A project-owned token contract is optional. Keep the contract and generated configuration separate from the product brief and preserve them across sessions.

## Import an existing contract

From the application directory, run `pnpm sambl-ui-config init ./project-contract.json`. Commit the project-owned `sambl.contract.json` and `sambl.config.json` created by the CLI. The {{framework}} integration regenerates the runtime configuration, used recipes, CSS, and TypeScript declarations during development and builds. Check the generated outputs, then run typecheck and build. For a single platform, use the web config selected by the integration.

Use `pnpm sambl-ui-gen list`, `pnpm sambl-ui-gen show <component>`, and `pnpm sambl-ui-gen code <component>` to inspect the installed public component contract. Compose application code through public `@sambl/ui` and `@sambl/icons` exports. Do not infer a component API from a design-layer name alone.

## Continue an existing project

Inspect `docs/product.md`, the committed contract and configuration, and local changes before regenerating anything. Treat generated files as disposable outputs and the committed contract as the durable design source. If a source differs from the recorded design, confirm the intended revision before replacing it.

## Figma when requested

Record the owner's choice and the source document. Use an authorized Figma connection only after access is granted. Keep the saved contract and component plan on the same revision. Verify variant axes, public names, modes, bindings, and important overrides in the design before using the result as an implementation reference. If Figma is declined or unavailable, continue with the approved contract or default design and note any deferred design work in `docs/product.md`.

## Without Figma

1. Keep the chosen contract in the project. The default design needs no project contract file. For an imported design, run `pnpm sambl-ui-config init ./project-contract.json` from the app directory and commit the resulting project files.
2. Inspect parts and variants with `pnpm sambl-ui-gen`. Build the first flow from public `@sambl/ui` components and project-owned compositions.
3. Run `pnpm typecheck`, `pnpm build`, and the relevant tests. Compare the rendered page at representative widths and interaction states. Record open design choices in `docs/product.md`.

## Product handoff

Record which contract and design sources were used, supported component parts and variants, and any unresolved differences. Check the rendered application at representative viewports and interaction states. Keep private files and credentials out of agent instructions and the repository.
