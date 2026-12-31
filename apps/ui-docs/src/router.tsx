import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { ApiModel, readApiModel } from './api-links';
import { summaryFor } from './component-summary';
import { createNavigation, guides, type Navigation, startPage } from './doc-routes';
import { ReferenceApp } from './reference-app';
import type { Source } from './reference-source';

export function pageMeta(source: Source, page?: Navigation['pages'][number]) {
  const api = page?.component && source.reference.publicApi?.components[page.component.name];
  const guide = [...guides, startPage].find((item) => item.path === page?.path);
  const title = page?.path === '/' ? 'What is Sambl UI?' : (page?.label ?? 'Page not found');
  const description = api
    ? summaryFor(api)
    : page?.group
      ? `Explore Sambl UI ${page.label.toLowerCase()} components, including ${page.group.components.map((item) => source.reference.publicApi?.components[item.name]?.exportName ?? item.name).join(', ')}.`
      : (guide?.description ??
        'Build accessible React interfaces with Sambl UI components, design tokens and project recipes.');
  return {
    title: `${title} · Sambl UI Docs`,
    description:
      description ?? `Explore the Sambl UI ${title} API, examples, and accessibility guidance.`,
  };
}

export function createDocsRouter(
  source: Source,
  history?: RouterHistory,
  serverStylePlacement: 'inline' | 'external' = 'inline',
) {
  const navigation = createNavigation(source.reference);
  const root = createRootRoute({
    notFoundComponent: () => (
      <ReferenceApp source={source} path="" serverStylePlacement={serverStylePlacement} />
    ),
  });
  const routes = Array.from(navigation.byPath.values(), (page) => {
    const api = page.component && source.reference.publicApi?.components[page.component.name];
    const route = createRoute({
      getParentRoute: () => root,
      path: page.path,
      loader: () => readApiModel(api?.exportName),
      component: function DocumentPage() {
        const model = route.useLoaderData();
        return (
          <ApiModel.Provider value={model}>
            <ReferenceApp
              source={source}
              path={page.path}
              serverStylePlacement={serverStylePlacement}
            />
          </ApiModel.Provider>
        );
      },
    });
    return route;
  });
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history,
    defaultPreload: 'intent',
    defaultStaleTime: Number.POSITIVE_INFINITY,
    defaultHashScrollIntoView: false,
    trailingSlash: 'never',
    caseSensitive: true,
  });
  return router;
}
