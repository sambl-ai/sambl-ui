# Sambl UI component catalog

The component catalog is generated from two sources of truth:

- [Token Contract v1](../packages/token-contract/README.md) defines sizes, dimensions, variants, states, layers, and composition relationships.
- The `@sambl/ui` public source generates `ui-code-api.json`, which defines exported families, compound parts, root elements, and authored public props.

Do not maintain a separate component or prop list in this document. Query the current catalog through the CLI:

```sh
pnpm --filter @sambl/ui generate:ui-code-api
pnpm --filter @sambl/token-contract build
pnpm -s ui:gen list --json
pnpm -s ui:gen show input --json
pnpm -s ui:gen code input --size 500 --part AddonStart --part AddonEnd
```

The independent [Sambl UI Docs](../apps/ui-docs/README.md) provides searchable navigation, live generated examples, applicable axes and states, anatomy, relationships, event and accessibility guidance, and code generation for every public family. It runs separately from Storybook and does not require Figma.

Storybook remains the interactive development and regression environment. Its variant cases come from runtime recipe metadata and valid Token Contract selectors. It does not infer props from the current Figma file, create separate cards for internal parts, or emulate interaction states with synthetic attributes. Input addons are demonstrated inside `Input`; Accordion disclosure is exercised with its real trigger, mouse, and keyboard behavior.

Figma can be an input to the wider Sambl workflow, but it is not the runtime API contract. Use the public API manifest for component props, generated JSX and Storybook controls.

See [UI code CLI](ui-code-cli.md) for deterministic code generation and portable MCP integration, and [Sambl UI](ui-kit.md) for installation, provider configuration, style props, extension with Board/Tappable, and consumer examples.
