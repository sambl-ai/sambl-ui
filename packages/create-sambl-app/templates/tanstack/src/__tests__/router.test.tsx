import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { getRouter } from '../router';

async function renderRoute(path: string) {
  const router = getRouter();
  router.update({ history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

it('renders the starter route inside the document with its title and favicon', async () => {
  const html = await renderRoute('/');
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('<title>Sambl UI Starter</title>');
  expect(html).toContain('href="/favicon.svg"');
  expect(html).toContain('Your TanStack Start project is ready');
  expect(html).toContain('src/routes/index.tsx');
});

it('provides a link home for unknown routes', async () => {
  const html = await renderRoute('/missing-page');
  expect(html).toContain('<h1>Page not found</h1>');
  expect(html).toContain('href="/"');
  expect(html).toContain('Go to home page');
});
