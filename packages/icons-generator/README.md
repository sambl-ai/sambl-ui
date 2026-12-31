# @sambl/icons-generator

Generate React components for `Icon` from `@sambl/ui` using prepared SVGs.

```sh
pnpm add -D @sambl/icons-generator
pnpm add @sambl/ui react@19 react-dom@19
pnpm sambl-icons --input ./raw-icons --output ./src/icons
# For logos and other color images:
pnpm sambl-icons --input ./raw-color --output ./src/color --color-mode preserve
```

Generation requires Node.js 22.18+. Generated components import `Icon` from `@sambl/ui`.

The API provides `generateIcons({ inputDir, outputDir, colorMode? })` and `transformIcon(svg, 'MyIcon', colorMode?)`. The default `colorMode` is `monochrome`: solid paints become `currentColor`, while `none` and transparency are retained. `preserve` keeps source colors. Mask paints are retained in both modes to avoid changing their brightness or geometry.

In the web app, open a project and its **Icons Generator** tab (`/projects/<id>?section=icons`). You can add several batches of up to 20 SVGs of 1 MB each. Previews and color choices are stored in browser IndexedDB, scoped by account and project within the available quota. Clearing site data deletes the collection. SVGs are sent to an authenticated Sambl server function for validation and transformation. Collections do not sync across devices.

Assign each icon **Monochrome (currentColor)** or **Preserve source colors**. Search and filters only change visibility. **Generate icons** processes the entire collection. Download the ZIP or save the `.tsx` files and `index.ts` together. The generator retains `viewBox`. Set an initial size when using a component, such as `<SparkleIcon size={20} />`. For mixed sets, the programmatic API accepts `prepareIcons([{path, svg, colorMode: 'preserve'}, ...])`. SVGO and SVGR remain on the server.

Source SVGs must have a `viewBox`. The generator uses SVGO to parse XML and the SVGR/Babel AST for JSX, retains internal references, and adds React `useId` when SVG IDs are referenced. External resources, active SVG elements, and event handlers are rejected. Inline presentation styles become attributes; expand unsupported CSS styles in an SVG editor first. Source titles and descriptions are removed: set the accessible name with `title` or `aria-label` when using the component.

The release bundles the SVGO source with reviewed selector dependencies. The published package installs `css-tree` and `csso` separately so their own data files remain available. The bundle's third-party licenses are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). When updating the optimizer, rerun `pnpm --filter @sambl/icons-generator test`, `pnpm --filter @sambl/icons-generator test:pack`, and `pnpm audit`; update the explicit bundled dependency list and notices if the source graph changes.

Directories are traversed recursively; relative paths contribute to export names (`arrows/left.svg` → `ArrowsLeftIcon`). Name collisions fail before writing. The generator updates only files with its own header and deletes only stale files listed in its `.sambl-icons.json`. Other files in the output directory are preserved. Each file is written through a temporary file and rename.

```tsx
import { PlusIcon } from '@sambl/icons';

<PlusIcon size={20} color="currentColor" /> // decorative icon
<PlusIcon size={20} title="Add" /> // standalone accessible name
```

`ref`, SVG props, and `className` are forwarded to `Icon`. A color icon does not change color when `color` changes if its fills are set in the source SVG. Generation does not load React or Ark UI in the CLI; only consumers of generated components need them.
