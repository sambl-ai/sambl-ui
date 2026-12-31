---
name: seo
description: Set page metadata, canonical URLs, and indexing rules for a Next.js App Router page.
---

# Next.js metadata

Set shared defaults in `src/app/layout.tsx` and page-specific values in the server `page.tsx` or segment `layout.tsx`. Use `export const metadata: Metadata` for static content. Use `generateMetadata` for data-dependent pages, awaiting promised `params` on dynamic routes. Keep this API in a server file, even if the screen renders an interactive client component.

For a public page, provide a descriptive title and description. Add an absolute canonical URL only when the deployment origin and public route are known. Provide Open Graph or social images only when a real asset exists. Mark private or duplicate pages for no indexing when the product calls for it. Do not derive a canonical URL from the current request host by default.

For example, a route that owns a static title can export `metadata` from its server file.

```tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description: 'Learn about this project.',
};
```

Inspect rendered `<head>` on a real route after `pnpm build`. The starter's root layout already contains a title. Consult the [Next.js metadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) for route-specific fields.
