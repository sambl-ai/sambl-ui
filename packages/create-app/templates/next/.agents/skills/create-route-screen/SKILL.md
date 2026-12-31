---
name: create-route-screen
description: Add or revise a Next.js App Router screen with correct server and client boundaries and Sambl composition.
---

# Next.js route screen

Use this skill for a page or layout under `src/app/`. A route belongs in `src/app/<segment>/page.tsx`. Put shared shell in `layout.tsx`, loading UI in `loading.tsx`, and route error UI in `error.tsx` only when the route needs them. Keep data fetching in server components where practical. Pass serializable data into small client components marked `'use client'` when they own state or event handlers.

Before writing JSX, inspect public Sambl parts with `pnpm sambl-ui-gen show <name> --json` or generate a composition with `pnpm sambl-ui-gen code <name>`. Compose responsive layout with Sambl core props and icons from `@sambl/icons`. Keep repeated product blocks in `src/components/` and route-specific wiring in the page. Use `next/link` for framework navigation and preserve its behavior when applying Sambl styling.

For a styled navigation link, ask the generator for the Next.js recipe with `pnpm sambl-ui-gen code link --input router=next`. Keep the framework link as the child so it owns navigation.

```tsx
import { Link } from '@sambl/ui';
import NextLink from 'next/link';

<Link asChild><NextLink href="/">Home</NextLink></Link>
```

Add a meaningful page title and description using the server-side metadata API described in the `seo` skill. Verify the route with `pnpm typecheck`, `pnpm build`, and browser navigation. `next.config.mjs` already calls `withSamblUi()`.
