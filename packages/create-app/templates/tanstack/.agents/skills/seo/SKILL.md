---
name: seo
description: Set page titles, descriptions, canonical URLs, and indexing rules in a TanStack Router route.
---

# TanStack route head

Put route-specific metadata in `createFileRoute(... )({ head: () => ({ meta: [...] }) })`. The root route already renders `<HeadContent />` and contains the document charset, viewport, and default title. Use loader data or route params when the title depends on the current route. Do not add a second manual `<head>` element to the page.

For a public page, provide a descriptive title and description. Add a canonical link only if the public deployment origin is known. Add social image metadata only when the image exists. Handle private or duplicate routes according to the product's indexing policy.

For example, add route metadata through the route's `head` option.

```tsx
import { createFileRoute } from '@tanstack/react-router';

function AboutPage() {
  return <main>About this project</main>;
}

export const Route = createFileRoute('/about')({
  head: () => ({
    meta: [
      { title: 'About' },
      { name: 'description', content: 'Learn about this project.' },
    ],
  }),
  component: AboutPage,
});
```

Run `pnpm typecheck` and `pnpm build`, then inspect the server-rendered `<head>` for the route. Refer to the [TanStack Router head guide](https://tanstack.com/router/latest/docs/guide/document-head-management) for the current API.
