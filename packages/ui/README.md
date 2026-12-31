# @sambl/ui

```sh
pnpm add @sambl/ui @sambl/ui-config react@19 react-dom@19
pnpm add -D @sambl/token-contract
pnpm sambl-ui-gen code button
```

For your own design, run `pnpm sambl-ui-config init ./project.zip` from the project root. A JSON contract also works. For Next.js, use `withSamblUi` from `@sambl/ui-config/next` and a client provider component. See the `@sambl/ui-config` README for an example.

These are compound React components built on Ark UI. The package provides structure, accessible behavior, and shared style props; the visual design comes from the external `config` passed to `SamblProvider`. Starter CSS and platform configurations are not built into `@sambl/ui`. Import all components and functions from `@sambl/ui`.

Use `sambl-ui-gen` to select valid sizes, dimensions, and compound parts (`docs/ui-code-cli.md` in the source repository). The CLI uses the Token Contract and the generated manifest of the actual public API, rather than a separate catalog or Figma-only props.

In a Vite project with `@sambl/ui-config` installed, add `samblUi()` to the plugin list in `vite.config.ts`. Keep the project's other plugins.

```ts
import { defineConfig } from 'vite';
import { samblUi } from '@sambl/ui-config/vite';

export default defineConfig({ plugins: [samblUi()] });
```

The plugin discovers project source files, selects used variant combinations, and includes their CSS. If no project files are present, it uses the starter `web` design. In dev and before a build, the plugin generates complete platform types. Wrap the app in `SamblProvider`.

```tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';

export function App() {
  return (
    <SamblProvider config={config}>
      <Button.Root size="400" variant="primary" intent="brand">
        <Button.Label>Continue</Button.Label>
      </Button.Root>
    </SamblProvider>
  );
}
```

For a custom design, save `sambl.contract.json` and, if needed, `sambl.config.json` at the app root. You can also copy `source/contract.json` and `source/config.json` from an export. In dev, the plugin updates declarations when these files change. If CI runs TypeScript before Vite, run `pnpm sambl-ui-config typegen` before type checking.

The guide (`docs/ui-config-integration.md` in the source repository) describes platform selection, dynamic values, and the CLI for other bundlers. Without the plugin, import a complete platform for a dynamic set of components. The `@sambl/ui-config/web`, `@sambl/ui-config/apple`, `@sambl/ui-config/android`, and other subpaths are generated from the modes of the selected platform collection. One config contains only the values and media boundaries for its platform. For dynamic selection, use `platforms`, `platformImports`, and `loadPlatformConfig(mode)` from `@sambl/ui-config/platforms`; the catalog itself does not load CSS for every platform. Change the outer provider's `config` to change the active appearance; use one platform at a time in a document.

`SamblProvider` includes a reset by default (`resetCss={true}`). Set `resetCss={false}` if you provide your own reset. Nested providers inherit the config and do not duplicate a reset that is already enabled. For SSR, pass the same config on the server and client. With the plugin, include CSS from the client manifest, or set `stylesheet: 'inline'` to have the provider insert styles into the markup. The `nonce` prop supports CSP. Browser-side Panda compilation and PostCSS are unnecessary. With a static renderer that extracts Sambl styles into the document head, use `serverStylePlacement="external"` during hydration to match the extracted HTML. The renderer must supply the styles outside the React root before the first paint. Leave the default `"inline"` in place for ordinary server rendering and streaming.

Without a config, visual design recipes are absent, but structure, behavior, and explicit style props still work.

To use an exported configuration without the plugin or CLI, download **UI Config** from Sambl. The ZIP contains `platforms/<mode>/config.ts`, recipe data, and matching types. Copy the entire directory for the desired platform, such as `platforms/web/`, into your app's `src/sambl/` and import the config from there.

```tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from './sambl/config';

export function App() {
  return <SamblProvider config={config}><Button.Root>Continue</Button.Root></SamblProvider>;
}
```

`config.ts` refers to adjacent `style-system.ts` and `recipe-css.ts` and includes recipe and style types, so copy the whole directory. The app needs no extra type imports. The types must be covered by `tsconfig.include`; `include: ["src"]` works. After changing a contract, export the ZIP again and replace the selected directory. CSS compilation inside the app is unnecessary. An app consuming the exported folder does not need to install `@sambl/ui-config`. See `docs/ui-config-integration.md` in the source repository for details.

React and React DOM 19.2+ are supported within React 19. Use matching versions of both packages.

## Monorepo development

From the workspace root:

```sh
pnpm exec turbo run build --filter=@sambl/ui-storybook...
pnpm --filter @sambl/ui-storybook dev
```

Storybook separates primitives (`Primitives`) and compositions (`Compositions`). Its Platform toolbar loads and applies one configuration, while Theme changes the theme within it. The catalog includes compound examples, controlled state, keyboard navigation, icons, and generation controls. The guide (`docs/ui-kit.md` in the source repository) describes the public API; Figma synchronization (`docs/figma-sync.md` in the source repository) covers design checks. Icons come from the separate `@sambl/icons` package.

Directories inside this package:

| Path | Purpose |
| --- | --- |
| `src/components/`, `src/system/` | Component sources, behavior, provider, and style prop handling. |
| `src/reset.css` | Source reset; the provider enables it through `resetCss`. |
| `src/generated/recipes/` | Prop metadata only: accepted sizes and dimensions. No visual recipes. |
| `src/generated/default-*.ts`, `css-properties.ts`, `reset.ts` | Generated types, CSS property list, and reset data for runtime. |
| `src/generated/system.ts`, `style-system.ts`, `recipe-css/` | Full starter design as a fixture for recipe, typography, and inheritance tests. These files are outside the public build graph and are not shipped in `dist`. |
| `scripts/` | Utility file generation and package size measurement. |
| `dist/` | Recreated build output: ESM, CJS, and public API declarations. This is the published directory. |
| `.temp/`, `.turbo/` | Check caches and reports; excluded from the package. |

`generate:default` recreates `src/generated/` from the starter contract and `src/reset.css`. Visual app configurations are compiled separately in `@sambl/ui-config`. `build` runs this generation, clears `dist`, emits ESM, CJS, and declarations, then prints a size report (`docs/ui-bundle-size.md` in the source repository). Do not edit generated files manually. `typecheck` and `test` run generation automatically before checking.

The `sambl/` and `styled-system/` directories, `panda.config.ts`, and root `tsconfig.tsbuildinfo` belonged to an earlier package build and are no longer used or generated. The current TypeScript cache lives in `.temp/tsconfig.tsbuildinfo`. Panda artifacts remain optional output of the compiler CLI `--out` for another project; they are unnecessary when consuming a ready platform config.

Run tests from the root with `pnpm exec turbo run test --filter=@sambl/ui`: the task graph builds the package first because the consumer typegen test uses public declarations from `dist`, just as an app consumer does. Running `pnpm --filter @sambl/ui test` directly requires a prior build.

Use `pnpm ui:coverage` to measure exercised lines and enforce the package minimum, then `pnpm ui:coverage:review` to see testing gaps. Run `pnpm ui:unused` for a separate source reachability and TypeScript unused declaration audit. It reports candidates for review and does not delete files. See `docs/ui-audit.md` in the source repository.

## Routing

`Link` accepts `href` and text. For framework navigation, pass a single router link through `asChild`. Route attributes stay on the child component. The DOM contains one link.

```tsx
// In a Next.js client component
import { Link } from '@sambl/ui';
import NextLink from 'next/link';

<Link asChild><NextLink href="/">Home</NextLink></Link>
```

```tsx
// Inside RouterProvider
import { Link } from '@sambl/ui';
import { Link as RouterLink } from '@tanstack/react-router';

<Link asChild><RouterLink to="/">Home</RouterLink></Link>
```
