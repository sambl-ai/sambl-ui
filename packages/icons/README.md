# @sambl/icons

ESM components for React 19.2+.

```sh
pnpm add @sambl/icons @sambl/ui react@19 react-dom@19
```

```tsx
import { PlusIcon } from '@sambl/icons';

<PlusIcon size={20} title="Add" />
```

Use a separate entry point to load only one icon set. The root import exports both sets.

```tsx
import { PlusIcon } from '@sambl/icons/mono';
import { LogoSamblColorIcon } from '@sambl/icons/color';
```

Omit `title` when an icon accompanies a text label. Decorative icons are hidden from screen readers by default. Third-party product logos belong to their respective owners.

## Monorepo development

```sh
pnpm exec turbo run build --filter=@sambl/icons...
# After changing a raw SVG:
pnpm --filter @sambl/icons generate
```

`scripts/generate.ts` uses the public `@sambl/icons-generator` API: `raw-icons/mono` is generated in `currentColor` mode, while `raw-icons/color` preserves source colors. The resulting TSX files live in the tracked `src/icons/mono` and `src/icons/color` directories. The generator reproduces them from raw SVG before a build. After adding or changing an SVG, run `pnpm --filter @sambl/icons generate` and commit the updated TSX with the SVG. Do not edit the TSX manually.

The package contains all 31 icons and 7 logos from the Assets page of the read-only Sambl UI Kit file. `figma-assets.inventory.json` was added when these assets were moved from Figma. It is a verifiable inventory of page and node IDs, source SVGs, color modes, and export names. The build generates components from the SVGs. A test compares every inventory entry with the SVGs and public exports. `cross` and `checkmark` retain their earlier export names `CloseIcon` and `CheckIcon`; the existing `SamblMarkIcon` from `raw-icons/color/sambl-mark.svg` is retained too. SVGs exported from Figma are used as-is: monochrome icons receive `currentColor` during generation, while color logos keep their fills.

Storybook's `Components/Icons/Catalog` shows every public export. `pnpm --filter @sambl/icons test` checks the inventory against raw SVGs and generated exports. The source `viewBox` of `LogoSamblFullColorIcon` is `106 × 24`; for proportional display, pass `width={106}` and `height={24}` (or the same ratio at another size).

To add an icon, place a prepared SVG with a `viewBox` in the appropriate raw directory and regenerate. See `@sambl/icons-generator` for details on modes, names, and SVG constraints.
