import { SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { NotFound } from '../not-found';
import '../styles/starter.css';
import '../styles/starter-sections.css';

export const Route = createRootRoute({
  head: () => ({
    links: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Sambl UI Starter' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <SamblProvider config={config}>{children}</SamblProvider>
        <Scripts />
      </body>
    </html>
  );
}
