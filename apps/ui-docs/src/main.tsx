import { RouterProvider } from '@tanstack/react-router';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createNavigation, locationPath } from './doc-routes';
import { readSource } from './reference-source';
import { createDocsRouter, pageMeta } from './router';
import { focusDestination } from './use-doc-location';

async function start(element: HTMLElement) {
  const source = await readSource();
  const navigation = createNavigation(source.reference);
  const path = locationPath(navigation);
  const router = createDocsRouter(source, undefined, 'external');
  let renderedPath = path;
  router.subscribe('onRendered', ({ toLocation }) => {
    const changedPage = renderedPath !== toLocation.pathname;
    renderedPath = toLocation.pathname;
    if (toLocation.hash || changedPage) {
      requestAnimationFrame(() => {
        if (router.state.location.href === toLocation.href) focusDestination(toLocation.hash);
      });
    }
    const { title, description } = pageMeta(source, navigation.byPath.get(toLocation.pathname));
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(toLocation.pathname, canonical.href).href;
  });
  window.addEventListener('hashchange', () => {
    if (window.location.hash) focusDestination(window.location.hash.slice(1));
  });
  await router.load();
  const app = <RouterProvider router={router} />;
  if (path && element.dataset.path === path) {
    // Match the server's Suspense boundaries when hydrating pre-rendered routes.
    router.ssr = { manifest: undefined };
    hydrateRoot(element, app);
  } else createRoot(element).render(app);
}
const element = document.getElementById('root');
if (!element) throw new Error('Missing root element');
start(element).catch(() => {
  createRoot(element).render(
    <div className="docs-error" role="alert">
      Sambl UI could not load. <a href={window.location.href}>Try again</a>
    </div>,
  );
});
