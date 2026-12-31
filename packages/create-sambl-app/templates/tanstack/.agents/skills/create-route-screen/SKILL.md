---
name: create-route-screen
description: Add or revise a TanStack Router route screen with typed route state and Sambl composition.
---

# TanStack route screen

Use this skill for a route under `src/routes/`. Keep `createFileRoute`, loaders, path params, search validation, route boundaries, and screen composition in the route file. Let reusable product sections live in `src/components/`. The route generator writes `src/routeTree.gen.ts`, so edit the source route and run `pnpm typecheck` before using new route types.

Inspect public Sambl parts with `pnpm sambl-ui-gen show <name> --json` or start from `pnpm sambl-ui-gen code <name>`. Compose layout using Sambl core props and glyphs from `@sambl/icons`. Use TanStack Router `Link` and typed `to`, `params`, and `search` values for navigation. Preserve navigation behavior when adding Sambl styling.

For a styled navigation link, ask the generator for the TanStack recipe with `pnpm sambl-ui-gen code link --input router=tanstack`. Keep the framework link as the child so it owns typed navigation.

```tsx
import { Link } from '@sambl/ui';
import { Link as RouterLink } from '@tanstack/react-router';

<Link asChild><RouterLink to="/">Home</RouterLink></Link>
```

Provide page metadata through the route's `head` function as described in the `seo` skill. Check the generated route, browser navigation, `pnpm typecheck`, and `pnpm build`.
