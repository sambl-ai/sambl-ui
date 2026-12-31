# Sambl UI Docs

The public site covers the default web configuration. Start at `/`, browse a category such as `/actions`, or link to a section with `/actions/button#api`. Search supports compound names such as `Input.AddonEnd` and keyboard navigation with ⌘K or Ctrl+K.

## Local development

```sh
pnpm exec turbo run build --filter=@sambl/ui-docs...
pnpm ui:docs
```

Open [Sambl UI Docs](http://127.0.0.1:6029). Run `pnpm --filter @sambl/ui-docs test` for generator checks and `pnpm --filter @sambl/ui-docs test:e2e` for browser and accessibility checks.

Vite renders the requested route on the development server. The initial response links the stylesheets and contains the document, so headings and navigation remain readable while React loads. The isolated playground loads separately. Use `SAMBL_REFERENCE_PRODUCTION=0` for development-server browser tests.

## Static deployment

TanStack Router uses the same paths at build time and in the browser. `pnpm --filter @sambl/ui-docs build` generates HTML with a page title, description, headings, links and API tables for each documented route. Set `SAMBL_DOCS_ORIGIN` to the public origin before building to generate absolute canonical links and `/sitemap.xml`.

Prerendering moves repeated runtime styles into the document head, keeping the last occurrence of each exact style tag to preserve cascade order. During hydration the provider registers shared styles before the site removes those temporary head tags. This optimization relies on a complete HTML document.

Serve `dist` at the site root with clean URLs. Resolve `/actions/button` to `/actions/button.html`, serve `/` from `index.html` and return a 404 for unknown routes. Serve assets, `/preview.html` and `/reference.json` directly. Vite preview supports these clean URLs. Use `SAMBL_REFERENCE_PRODUCTION=1 pnpm --filter @sambl/ui-docs test:e2e` after building to check the static output.

The generated site shares tokens and fonts with the isolated playground. Each frame loads only the selected component family, its recipe dependencies and the comparison controls. Use the [CLI](../../docs/ui-code-cli.md) or MCP in a project for examples based on its own design contract.
