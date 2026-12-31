import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { renderToString } from 'react-dom/server';
import { createNavigation } from './doc-routes';
import type { Source } from './reference-source';
import { createDocsRouter, pageMeta } from './router';

function separateRuntimeStyles(markup: string) {
  const lastOccurrence = new Map<string, number>();
  const content = markup.replace(
    /<style\b(?=[^>]*\bdata-sambl-runtime=)[^>]*>[\s\S]*?<\/style>/g,
    (style, offset: number) => {
      lastOccurrence.set(style, offset);
      return '';
    },
  );
  const styles = [...lastOccurrence]
    .sort((first, second) => first[1] - second[1])
    .map(([style]) => style.replace('<style ', '<style data-sambl-ssr-static="" '))
    .join('');
  return { content, styles };
}

export async function renderPage(source: Source, path: string) {
  const navigation = createNavigation(source.reference);
  const page = navigation.byPath.get(path);
  if (!page) return undefined;
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createDocsRouter(source, history);
  await router.load();
  const markup = renderToString(<RouterProvider router={router} />);
  if (
    router.state.matches.some((match) => match.status !== 'success') ||
    !markup.includes('<h1') ||
    markup.includes('<!--$!')
  ) {
    throw new Error(
      `Could not render ${path}: ${router.state.matches.find((match) => match.error)?.error ?? markup.slice(0, 200)}`,
    );
  }
  const { content, styles } = separateRuntimeStyles(markup);
  return { path, markup: content, styles, ...pageMeta(source, page) };
}

export async function* renderPages(source: Source) {
  for (const path of createNavigation(source.reference).byPath.keys()) {
    const page = await renderPage(source, path);
    if (page) yield page;
  }
}
