# @sambl/ui-config

Style and type compiler for `@sambl/ui`. Requires Node.js 22.18+. An app uses one platform at a time.

```sh
pnpm add @sambl/ui @sambl/ui-config react@19 react-dom@19
```

## Project design

The built-in starter works immediately. To connect your own design, run one of these commands from the app root.

```sh
pnpm sambl-ui-config init ./project.zip
pnpm sambl-ui-config init ./brand.contract.json
pnpm sambl-ui-config init ./overrides.json
```

A **Create config** ZIP contains `source/contract.json` and `source/config.json`. The first defines tokens, modes, and components. The second contains compilation rules and may be an empty object. The source contract cannot be recovered from a compiled output that does not include source files.

The command saves `sambl.contract.json` and `sambl.config.json`, generates complete types in `src/sambl.d.ts`, `app/sambl.d.ts`, or `sambl.d.ts`, and warns before replacing files with different contents. Use `--check` to compare and `--replace` to update with a backup. For one-time type generation, run `pnpm sambl-ui-config typegen`.

## Vite 8

Add the plugin to the existing list. Keep React or framework plugins already used by your project.

```ts
import { samblUi } from '@sambl/ui-config/vite';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [samblUi()] });
```

Import `config` from `@sambl/ui-config/web` in the provider module. During builds, the plugin selects the needed recipes and includes their CSS. Without the plugin, this import returns the complete platform configuration.

## Next.js 16

```js
// next.config.mjs
import { withSamblUi } from '@sambl/ui-config/next';

export default withSamblUi({});
```

`next dev` and `next build` create `sambl-config.ts` alongside the declarations. Import it through a relative path in a client component. The following example uses an app with an `app` directory and no `src` directory.

```tsx
// app/providers.tsx
'use client';

import { SamblProvider } from '@sambl/ui';
import type { ReactNode } from 'react';
import config from './sambl-config';

export function Providers({ children }: { children: ReactNode }) {
  return <SamblProvider config={config}>{children}</SamblProvider>;
}
```

Wrap the root layout's `body` content in `<Providers>`. For another bundler, run `pnpm sambl-ui-config init --runtime-out src/sambl-config.ts --entry src/main.tsx`. See `pnpm sambl-ui-config --help` for all options.
