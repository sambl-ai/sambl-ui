import type { ReactNode } from 'react';
import { Providers } from '../providers';
import '../styles/starter.css';
import '../styles/starter-sections.css';

export const metadata = { title: 'Sambl UI Starter', icons: { icon: '/favicon.svg' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
