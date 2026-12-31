# Sambl UI code reference and CLI

The `sambl-ui-gen` CLI from `@sambl/token-contract` reads a full Token Contract or the bundled starter and returns only the component slice requested. Public React parts come from `@sambl/ui`'s generated API manifest. The same pure request API and portable reference artifact can be used by an MCP server without loading the monorepo or maintaining another component catalog.

The `project figma-plan` command reads the full project contract and accepts an exact public `--family` name.

## Install and run in your application

```sh
pnpm add @sambl/ui @sambl/ui-config
pnpm add -D @sambl/token-contract
pnpm sambl-ui-gen list --query input --json
pnpm sambl-ui-gen list --query SegmentedControl.Item.Label --json
pnpm sambl-ui-gen show list --json
pnpm sambl-ui-gen show button --json
pnpm sambl-ui-gen code semantic-text --set variant=paragraph-m
pnpm sambl-ui-gen code toast --part Icon
pnpm sambl-ui-gen code button --size 400 --set variant=primary --set intent=brand
pnpm sambl-ui-gen code input --size 500 --part AddonStart --part AddonEnd
pnpm sambl-ui-gen code field --input example=controlled --part ClearTrigger --part SupportingEnd
pnpm sambl-ui-gen code field --input example=validation
pnpm sambl-ui-gen code textarea --input example=controlled
pnpm sambl-ui-gen code textarea --prop rows=2 --prop maxRows=5
pnpm sambl-ui-gen code textarea --input example=fixed --prop rows=5
pnpm sambl-ui-gen code textarea --input example=unlimited
pnpm sambl-ui-gen code textarea --input example=addon
pnpm sambl-ui-gen code field --input example=phone
pnpm sambl-ui-gen code inline-input --input example=unit
pnpm sambl-ui-gen code inline-input --input example=unit --part AddonStart --prop symbolPlacement=start
pnpm sambl-ui-gen code inline-input --input example=unit-render-props
pnpm sambl-ui-gen code input --input example=unit --part AddonStart
pnpm sambl-ui-gen code textarea --input example=unit --part AddonEnd --part-prop AddonEnd.alignSelf=flex-end
pnpm sambl-ui-gen code field --input example=unit --part Input.AddonEnd
pnpm sambl-ui-gen code inline-input --input example=no-placeholder
pnpm sambl-ui-gen code character-count --prop count=8 --prop total=32 --prop error=true
pnpm sambl-ui-gen code field --input example=password
pnpm sambl-ui-gen code field --input example=search --input loading=true --input label=false
pnpm sambl-ui-gen code field --part LabelEnd --part SupportingStart --part Input.AddonEnd
pnpm sambl-ui-gen code input --input example=masked --prop showMask=true
pnpm sambl-ui-gen code textarea --input example=masked --prop showMask=true
pnpm sambl-ui-gen code inline-input --input example=currency
pnpm sambl-ui-gen code list --size 600 --part-prop Item.size=400
pnpm sambl-ui-gen code select --input example=grouped
pnpm sambl-ui-gen code select --input example=custom
pnpm sambl-ui-gen code select --input example=controlled
pnpm sambl-ui-gen code checkbox --input example=controlled-group
pnpm sambl-ui-gen code chips --input example=item-disabled
pnpm sambl-ui-gen code accordion --input example=board
pnpm sambl-ui-gen code slider --input example=range --input defaultValue=20,80 --part ValueText
pnpm sambl-ui-gen code slider --input example=controlled --input max=200 --input step=5 --input value=20,80,140
pnpm sambl-ui-gen code loader --set variant=static --set tone=dark
pnpm sambl-ui-gen code loader --input example=custom
```

Use `--input example=controlled` to generate a stateful React example for a value control. For Slider, pass one comma-separated number per thumb in ascending order. Supply either `value` for a controlled example or `defaultValue` for an initial position. The optional `min`, `max` and `step` inputs default to 0, 100 and 1. `example=board` wraps Accordion, Cell or List in a Board surface.

In JavaScript, call `listUiCodeComponents(reference, 'SegmentedControl.Item.Label')` or `listUiCodeComponents(contract, 'SegmentedControl.Item.Label', uiCodeApiManifest)`. The helper without a manifest can search contract names only. Import the manifest from `@sambl/ui/ui-code-api` and the helper from `@sambl/token-contract/ui-code`.

Qualified searches return the owner and `matchedParts`. For example, `SegmentedControl.Item.Label` returns `segmented-control` with `Item.Label`. Import only `SegmentedControl`. `show` keeps exact contract keys in `composes` and `usedBy`. Its `recipeParts` map identifies linked public paths such as `items.list-item` → `List.Item`. Internal graph nodes are never standalone JSX imports.

The CLI validates a supplied `--contract` before projecting its reference. Validation errors exit nonzero and `--json` includes `INVALID_CONTRACT` with the failing token path when available. A portable `--reference` describes the API and graph without the underlying style values. Validate the full contract before exporting it.

In a project with categories, `show` and `export` include the resolved `category` object with `id`, `name` and `order`. Its `id` matches the unprefixed key in `components.categories`. For example, `categoryID:bc111996` in a starter component resolves to `{"id":"bc111996","name":"Content","order":5}`. The CLI converts legacy `category:…` keys and references on import. Use `project create --contract old.json --out migrated.json` to save the updated format in a separate file.

The CLI discovers the public API manifest from the installed `@sambl/ui` package. For a separately generated manifest, pass `--api-manifest <file>`. Use `--contract <file>` to replace the starter with a full project contract. The file may contain raw `TokenContractV1` or a web export object with a `contract` field. The `--reference` option accepts the portable artifact described below. `--help` lists commands and options.

With an installed API manifest, `show input --json` returns the React surface in `data.publicParts`. For Input, InlineInput and Textarea the list is `Root`, `AddonStart`, `AddonEnd` and `ClearTrigger`. Use `data.optionalParts` for the slots accepted by `--part`. The `layers` map describes styling and Figma nodes. Never derive JSX identifiers from it. A raw design contract without a verified API manifest can omit `publicParts`.

A direct export has an empty `parts` array. For example, the SemanticText command emits `<SemanticText variant="paragraph-m">Project updated</SemanticText>`. Use `--prop` for its public props. Compound components expose named parts, as in the following Button example.

```tsx
import { Button } from '@sambl/ui';

<Button.Root size="400" variant="primary" intent="brand">
  <Button.Label>Save changes</Button.Label>
</Button.Root>;
```

For application migrations, choose the public primitive by behavior as well as visual tokens:

| Existing UI | Sambl composition | Contract notes |
| --- | --- | --- |
| Sign-in screen | `Board.Root as="section"` with `SemanticText`/`Typography` and `Button.Root` | Button sizes `300`/`400`, `variant="primary"`, `intent="brand"`; keep `loading`, `disabled`, and `onClick` as behavior. |
| Account legal row | `Tappable asChild` with an anchor and `Cell` parts | Preserve the anchor's destination, keyboard activation, and accessible text. |
| Product danger button | `Button.Root intent="negative"` | The contract calls this intent `negative`, not `danger`. |
| Create account confirmation dialog | Keep the existing `AlertDialog` behavior | `Popup` is a Dialog, so it is not a semantic substitute for an alert dialog. |

Use `--input example=controlled` with `input`, `inline-input`, `textarea` or `field` for a React example with `value` and `onChange`. Masked controls use `onValueChange` for formatted text. In a field, `--part ClearTrigger` emits a caller-supplied clear action and `--part SupportingEnd` adds a `CharacterCount` that follows the editor. The validation example reads the original error object from a supporting callback.

The default `Textarea.Root` grows from one to five rows. Set positive `rows` and `maxRows` with `--prop`. The fixed example accepts `rows` alone. The unlimited example uses `autoResize`. The addon example places a live character count inside `Textarea.AddonEnd`. Use `--part AddonStart` to add content before the editor. The Field textarea example supports validation and counting. The phone example uses the mask `+9 999 999 99 99`.

The `masked` example uses `AA-9999` for two Unicode letters and four digits. It sets `placeholder="AA-9999"` so the format is visible while empty, including when `showMask` is off. `--prop showMask=true` shows the unfilled slots as `A` and `9` while editing, preserving literals. A backslash escapes the next character. The `*` slot accepts a letter or digit.

`InlineInput.Root` wraps automatically at the minimum font size. The `unit` example extracts a localized label from `Intl.NumberFormat`. Set `Root.symbolPlacement` to `start` or `end` to select `AddonStart` or `AddonEnd` on all three editors. Choose `inline` to include the label in the editable string. Automatic placement follows a single slot, then a single render function, then the end. A missing target is added automatically. Both render functions receive `intlUnit` and the resolved `symbolPlacement`, including in inline mode. When both functions use the unit, check the placement to render it only once. For `example=unit-render-props`, choose the Intl unit with `--input unit=gram` (kilogram, pound, gram or ounce) and its spelling separately with `--input unitDisplay=long` (short, long or narrow). The postfix renders the localized `intlUnit` from context.

Textarea addons align with the first line by default. Each addon accepts `alignSelf` with `flex-start`, `center` or `flex-end`. Select the part before setting its alignment.

The Input command places native editor props on `Input.Root` and emits the requested addons as children. Plain inputs omit addons unless selected. Accordion emits a real `Item` with `ItemTrigger`, `ItemIndicator`, and `ItemContent`; clicking or pressing Enter/Space on the trigger toggles it. An unsupported axis, value, size, part, or non-cartesian combination such as `loader --set variant=static --set tone=brand` exits nonzero with `INVALID_SELECTION`. Components that require runtime data or a compound structure the CLI cannot infer return `NEEDS_INPUT` instead of an inert Root example. Interaction states are not generated as JSX variant props. Bind behavior through the component's real event API and native/Ark semantics.

## Build the application config

A successful `code --json` response and the MCP `generate_ui_code` result both include `data.runtime.components`, the named UI imports of that snippet, and `data.runtime.command`, a starter web command for the whole app. Plain `code` still prints just the JSX.

### Connect SamblProvider in Vite

Add the plugin from `@sambl/ui-config` to the existing plugins in `vite.config.ts`.

```ts
import { defineConfig } from 'vite';
import { samblUi } from '@sambl/ui-config/vite';

export default defineConfig({ plugins: [samblUi()] });
```

Wrap your application once. The same code works with the default web design and with a project contract that defines a web platform.

```tsx
import { SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import { App } from './app';

export function Root() {
  return <SamblProvider config={config}><App /></SamblProvider>;
}
```

The plugin discovers source files, selects the recipe combinations used in your app and extracts their CSS. It generates full types before the build and watches project files in dev. To use your own design, copy the exported `source/contract.json` and `source/config.json` into the app's `source` directory or create a new contract in the app root. Compiler overrides in `sambl.config.json` are optional.

```sh
pnpm sambl-ui-gen project create --out sambl.contract.json
```

If CI checks types before starting Vite, generate the declarations first. The CLI uses the same file discovery as the plugin.

```sh
pnpm sambl-ui-config typegen && pnpm tsc -b
```

For an explicit selection, run `pnpm sambl-ui-config typegen --contract project.json --config overrides.json --platform web --out ./src/sambl.d.ts`. Add `--check` to verify tracked declarations without writing. For SSR, include styles from the client manifest or set `stylesheet: 'inline'`.

### Import a project or use Next.js

Run `pnpm sambl-ui-config init ./project.contract.json` once with a full project contract. A configuration ZIP or compiler overrides JSON also works. [Initialization](./ui-config-init.md) explains how missing inputs are chosen. With [Next.js](./ui-config-next.md), wrap `next.config` with `withSamblUi()` from `@sambl/ui-config/next` and import the generated module in a client provider. Dev and build prepare it automatically.

### Generate a standalone module for other bundlers

Save your JSX first. From the app root, run one command before each build. The first uses the discovered project or the default web design. The second selects two specific files.

```sh
pnpm sambl-ui-config --entry ./src/main.tsx --platform web --runtime-out ./src/sambl-config.ts
pnpm sambl-ui-config --contract ./sambl.contract.json --config ./sambl.config.json \
  --entry ./src/main.tsx --platform web --runtime-out ./src/sambl-config.ts
```

In `src/main.tsx`, replace the platform import in the provider example with `import config from './sambl-config'`. Keep `@sambl/ui-config` installed in the application and set paths relative to its root. Use `--check` for a tracked module in CI.

Set `--entry` to your JS/TS entry point and repeat it for other roots. Use `--scan <dir>` only to include every source file in a directory. The scanner reads imports, JSX or React element props, and literal Core values. It keeps the observed recipe combinations and expands unknown axes conservatively. Use `--recipes` to include combinations from external templates or `--css-out` to write a separate stylesheet that you import once. Add `--components` for other sources such as MDX and `--tokens` or `--presets` for computed values. See [configuration integration](ui-config-integration.md) for project discovery, explicit selection and the full-platform fallback.

## Create and edit a local project

Run this example from an application with `@sambl/token-contract` installed. For an existing project, replace the first `create` command with `pnpm sambl-ui-gen project create --contract ./sambl.contract.json --out "$dir/contract.json"`. Both paths validate the full Token Contract v1 before writing.

```sh
dir=$(mktemp -d)
pnpm sambl-ui-gen project create --out "$dir/contract.json"
pnpm sambl-ui-gen project validate --contract "$dir/contract.json" > "$dir/revision.json"
node --input-type=module - "$dir" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const dir = process.argv[2];
const { ok, revision } = JSON.parse(readFileSync(dir + '/revision.json', 'utf8'));
if (!ok) throw new Error('Review revision.json before editing');
const changes = [
  {
    path: ['core', 'palette', 'brand', '500'],
    value: {
      collection: 'theme',
      valueType: 'color',
      values: { light: '#006655', dark: '#55EEBB' },
    },
  },
  { path: ['core', 'size', '300'], value: 36 },
];
writeFileSync(dir + '/changes.json', JSON.stringify({ baseRevision: revision, changes }));
JS
pnpm sambl-ui-gen project preview --contract "$dir/contract.json" --changes "$dir/changes.json"
pnpm sambl-ui-gen project apply --contract "$dir/contract.json" --changes "$dir/changes.json" \
  --out "$dir/contract.json"
```

Each path is an array of exact keys ending at an existing token, without a final `value` segment. Edit core tokens, semantic tokens outside `semantic.styles`, or tokens in a component's `size`, `theme` or `states`. Supply one replacement per path. Preserve every mode, collection and value type. For structural changes, import a complete contract.

Preview prints the changed paths and before/after values, abbreviating long values. Apply checks the same base revision again. On `CONFLICT_REVISION`, inspect the current contract, validate it and preview the revised changes.

Only `create` and `apply` accept and require `--out`. Writes are atomic. Choose a new file or apply in place to the regular input file. Project commands emit JSON and exit nonzero on error.

Local clients can import `runUiProject`, `UiProjectRequest`, `UiProjectChange` and `UiProjectResult` from `@sambl/token-contract/ui-code`. Call `await runUiProject({ schemaVersion: 1, action: 'preview', contract, baseRevision, changes })` in an environment with Web Crypto. Preview and apply return the same validated candidate as `contract`, its SHA-256 `revision` over canonical JSON, and `changedPaths`. The function never writes files. Keep the full model local and check `ok` and `diagnostics` before saving.

## Portable artifact and MCP integration

```sh
pnpm sambl-ui-gen export --contract project-contract.json --out ui-code-reference.json
pnpm sambl-ui-gen show input --reference ui-code-reference.json --json
pnpm sambl-ui-gen code input --reference ui-code-reference.json --size 500 --json
```

These commands run from your application root, so relative file paths resolve there. The CLI discovers the installed public API manifest; pass `--api-manifest` during `export` only for a separately generated manifest. It is embedded in the artifact. The artifact type is `UiCodeReferenceSnapshot` from `@sambl/token-contract/ui-code`:

```json
{
  "kind": "sambl-ui-code-reference",
  "schemaVersion": 1,
  "components": [],
  "publicApi": {
    "schemaVersion": 1,
    "package": { "name": "@sambl/ui", "version": "0.1.0" },
    "components": {}
  }
}
```

The arrays and maps shown empty above are filled from the contract and generated public exports. `components` includes item, shared, and API-only `library` entries; API-only entries such as Board have empty token axes rather than invented values. The output is deterministic for a given contract and manifest. The web ZIP already contains both the lossless `source/contract.json` and the matching portable `source/ui-code-reference.json`; use the latter directly with `--reference`. To rebuild it outside the web application, combine the full contract with the matching `@sambl/ui` `ui-code-api.json` v1 through the CLI `export` command. Search and context work on the raw web export alone; code generation requires the public API manifest and returns `NEEDS_INPUT` if it is absent. An external `sambl-mcp-app` can vendor the resulting artifact at build time and call the pure ESM module `@sambl/token-contract/ui-code`. There are no Node, browser, React, or filesystem imports in that entry.

```ts
import { runUiCode } from '@sambl/token-contract/ui-code';
import type { UiCodeReferenceSnapshot, UiCodeRequest } from '@sambl/token-contract/ui-code';

const request: UiCodeRequest = {
  schemaVersion: 1,
  action: 'code',
  component: 'input',
  selection: { size: '500', parts: ['AddonStart', 'AddonEnd'] },
};
const result = runUiCode(request, reference as UiCodeReferenceSnapshot);
// { schemaVersion: 1, action: 'code', ok: true,
//   data: { code: "import { Input } ...", ... }, diagnostics: [] }
```

When `items` and `shared` contain the same name, unqualified requests prefer `items`. Use `show input --section shared` to inspect the internal recipe. JSX always renders the public item. For an explicit shared request the CLI checks the selection against both recipes and reports `PUBLIC_ITEM_RECIPE` on success. A size or dimension available only on the shared recipe fails with `INVALID_SELECTION`.

`action` is `search`, `context`, or `code`. `search` accepts `query`; `context` and `code` accept `component` and optional `section: 'items' | 'shared' | 'library'`. `code` accepts `selection.size`, `selection.dimensions`, `selection.props`, `selection.partProps`, `selection.parts`, and `selection.inputs`. `publicProps` in component context lists source-derived component props separately from token dimensions; use `--prop key=value` for their listed string values. `acceptsCustom: true` means the component API also accepts a custom object, which needs hand-authored code. Image requires `src` and `alt`; Markdown uses the contract `tag` axis. Markdown `tag=image` also requires `src` and `alt`. Use exactly `alt=` for a decorative image or meaningful nonblank text for an informative image; whitespace-only alt is rejected, and meaningful text is emitted as entered. Unknown or irrelevant input keys fail with `INVALID_SELECTION`. Responses use `{schemaVersion:1, action, ok, data?, diagnostics:[{code,message}]}`. `runUiCode` also accepts a raw Token Contract or `{contract: TokenContractV1}` web export directly. A consumer should reject an `ok: false` response and display its diagnostics. No Figma service or file is required.

Part-specific authored props appear as `partProps` in component context and as `publicApi.components[name].partProps` in the portable snapshot. Pass `selection.partProps: { Center: { variant: 'prominent' } }` in an MCP `code` request, or `--part-prop Center.variant=prominent` in the CLI. Invalid part names or values return `INVALID_SELECTION`; a valid value that lacks a supported composition template returns an explicit diagnostic. The generated manifest and snapshot are the exchange format for a separate MCP server.

```sh
pnpm sambl-ui-gen code markdown --set tag=image --input src=/images/example.png --input alt='Example image'
pnpm sambl-ui-gen show shape --json
pnpm sambl-ui-gen code shape --prop shape=circle
pnpm sambl-ui-gen code shape --part-prop Vector.shape=circle
pnpm sambl-ui-gen show chips --json
pnpm sambl-ui-gen code chips --prop layout=single-row --set intent=neutral --part-prop Item.intent=brand
pnpm sambl-ui-gen code field --input example=password
pnpm sambl-ui-gen code input --prop invalid=true --prop readOnly=true
pnpm sambl-ui-gen code button --prop loading=true
pnpm sambl-ui-gen code snackbar --input example=connection
pnpm sambl-ui-gen code icon --input example=packs
pnpm sambl-ui-gen code icon --input example=mono
pnpm sambl-ui-gen code icon --input example=color
pnpm sambl-ui-gen show nav-bar --json
pnpm sambl-ui-gen code nav-bar --part-prop Center.variant=prominent
```

## Installed use

Install `@sambl/token-contract` in the project that uses `@sambl/ui`. It provides the `sambl-ui-gen` binary. Install `@sambl/ui-config` for the other CLI, `sambl-ui-config`. The short [pnpm form](https://pnpm.io/cli/exec) works when the command name does not conflict with a built-in command. Use `pnpm exec` to select a local binary explicitly.

| Manager | Install both CLIs | Generate a button | Initialize the design |
|---|---|---|---|
| pnpm | `pnpm add @sambl/token-contract @sambl/ui-config` | `pnpm sambl-ui-gen code button` | `pnpm sambl-ui-config init ./project.contract.json` |
| npm | `npm install @sambl/token-contract @sambl/ui-config` | `npx sambl-ui-gen code button` | `npx sambl-ui-config init ./project.contract.json` |
| Yarn | `yarn add @sambl/token-contract @sambl/ui-config` | `yarn sambl-ui-gen code button` | `yarn sambl-ui-config init ./project.contract.json` |
| Bun | `bun add @sambl/token-contract @sambl/ui-config` | `bun sambl-ui-gen code button` | `bun sambl-ui-config init ./project.contract.json` |

Run the commands in the workspace where the CLI is installed. [npx](https://docs.npmjs.com/cli/v11/commands/npx/) can fetch a missing package. Use `npx --no sambl-ui-gen code button` to decline automatic installation.

For project scripts, use `pnpm dev`, `npm run dev`, `yarn dev` or `bun dev`. [Bun](https://bun.sh/docs/runtime) has built-in `build` and `test` commands, so use `bun run build` and `bun run test` to run the scripts from package.json.

### Link with a router

The default `pnpm sambl-ui-gen code link` emits a single native link. Pass the router option for client-side navigation. Keep the destination and router-specific props on the child. Sambl's `asChild` forwards styles and the ref to the same anchor.

```sh
pnpm sambl-ui-gen code link --input router=next
pnpm sambl-ui-gen code link --input router=tanstack
```

In a [Next.js Client Component](https://nextjs.org/docs/app/api-reference/components/link), use `href` on NextLink. You can set `prefetch` and `replace` on it.

```tsx
'use client';

import { Link } from '@sambl/ui';
import NextLink from 'next/link';

export function HomeLink() {
  return <Link asChild><NextLink href="/">Home</NextLink></Link>;
}
```

Under [TanStack Router](https://tanstack.com/router/latest/docs/framework/react/guide/navigation), set `to`, `params` or `search` on the router link to keep type checking against the route tree.

```tsx
import { Link } from '@sambl/ui';
import { Link as RouterLink } from '@tanstack/react-router';

export function HomeLink() {
  return <Link asChild><RouterLink to="/">Home</RouterLink></Link>;
}
```

For MCP use `generate_ui_code` with `{ "component": "link", "selection": { "inputs": { "router": "next" } } }`. The router may also be `"tanstack"`.

### Installed checks

The installed CLI discovers `@sambl/ui/ui-code-api` automatically. Use `--ui-version` when you need to require a specific installed UI version. A portable reference whose embedded manifest disagrees with the installed UI manifest fails with `UI_VERSION_MISMATCH`.
