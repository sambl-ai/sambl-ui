import {
  type UiCodeComponentReference,
  type UiCodeReferenceSnapshot,
  uiCodeOwner,
} from '@sambl/token-contract/ui-code';
import { categoryFor, groupReferences } from './reference-categories';
import { titleCase } from './reference-format';

export type Destination = Pick<UiCodeComponentReference, 'name' | 'section'>;
type Group = ReturnType<typeof groupReferences>[number];
interface Page {
  path: string;
  label: string;
  target: Destination;
  component?: UiCodeComponentReference;
  group?: Group;
}
const guide = (name: string, label: string, path: string, description: string) => ({
  label,
  path,
  description,
  target: { name, section: 'library' } as const,
});
export const overviewPage = guide(
  'overview',
  'Overview',
  '/',
  'Get to know the components, design tokens and configuration.',
);
export const guides = [
  guide(
    'installation',
    'Installation',
    '/get-started/installation',
    'Add Sambl to a React project and set up SamblProvider.',
  ),
  guide(
    'create-sambl-app',
    'Create Sambl App',
    '/get-started/create-sambl-app',
    'Start with Next.js or TanStack Start in a single app or a monorepo.',
  ),
  guide(
    'core',
    'Core',
    '/get-started/core',
    'Explore style props, layout, responsive values and composition.',
  ),
];
export const startPage = guide(
  'get-started',
  'Get Started',
  '/get-started',
  'Choose a guide to start building.',
);
export const categoryPath = (name: string) => `/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
export const componentPath = (item: UiCodeComponentReference) =>
  `${categoryPath(categoryFor(item).name)}/${item.name}`;
export function sectionPage(group: Group) {
  const path = categoryPath(group.category.name);
  return {
    path,
    label: group.category.name,
    target: { name: path, section: 'library' } as const,
    group,
  };
}
export function createNavigation(reference: UiCodeReferenceSnapshot) {
  const api = reference.publicApi?.components ?? {};
  const owners = reference.components.filter(
    (item, i, all) =>
      Object.hasOwn(api, item.name) && all.findIndex((other) => other.name === item.name) === i,
  );
  const categories = groupReferences(owners).map((group) => ({
    page: sectionPage(group),
    children: group.components.map((component) => ({
      label: api[component.name]?.exportName ?? titleCase(component.name),
      path: componentPath(component),
      target: component,
      component,
    })),
  }));
  const sections = [{ page: startPage, children: guides }, ...categories];
  const pages: Page[] = [
    startPage,
    ...guides,
    ...categories.flatMap(({ page, children }) => [page, ...children]),
  ];
  const byPath = new Map<string, Page>([overviewPage, ...pages].map((page) => [page.path, page]));
  const byName = new Map<string, Page>(
    [overviewPage, ...pages].map((page) => [page.target.name, page]),
  );
  return { owners, sections, pages, byPath, byName };
}

export type Navigation = ReturnType<typeof createNavigation>;

// Normalize saved links once. All navigation and copied URLs use the new paths.
export function locationPath(navigation: Navigation) {
  const url = new URL(window.location.href);
  const legacy = url.pathname === '/' && url.searchParams.get('component');
  if (legacy) {
    const provider = legacy === 'core' && url.hash === '#provider';
    const name = legacy === 'getting-started' ? 'create-sambl-app' : uiCodeOwner(legacy);
    const page = navigation.byName.get(provider ? 'installation' : name);
    if (!page) return '';
    url.pathname = page.path;
    if (provider) url.hash = '#vite';
    if (url.hash === '#contract') url.hash = '';
    url.searchParams.delete('component');
    url.searchParams.delete('section');
    window.history.replaceState(null, '', url);
  }
  return url.pathname.replace(/\/$/, '') || '/';
}
