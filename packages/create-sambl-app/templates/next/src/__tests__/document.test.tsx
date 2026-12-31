import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import RootLayout, { metadata } from '../app/layout';
import Home from '../app/page';

it('renders the Next.js route with the generated Sambl provider and document metadata', () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <Home />
    </RootLayout>,
  );
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('Your Next.js project is ready');
  expect(html).toContain('src/app/page.tsx');
  expect(html).toContain('data-sambl-root="button"');
  expect(metadata.title).toBe('Sambl UI Starter');
  expect(metadata.icons.icon).toBe('/favicon.svg');
});
