import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';

const fallback = { id: 'unsorted', name: 'Unsorted', order: 1 };
export function categoryFor(component: UiCodeComponentReference) {
  return component.category ?? fallback;
}

export function groupReferences(components: UiCodeComponentReference[]) {
  const groups = new Map<
    string,
    { category: ReturnType<typeof categoryFor>; components: UiCodeComponentReference[] }
  >();
  for (const component of components) {
    const category = categoryFor(component);
    const group = groups.get(category.id) ?? { category, components: [] };
    group.components.push(component);
    groups.set(category.id, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      a.category.order - b.category.order || a.category.id.localeCompare(b.category.id, 'en'),
  );
}
