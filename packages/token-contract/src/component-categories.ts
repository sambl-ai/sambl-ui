import type { TokenComponentCategory, TokenComponentsSection } from './contracts';

export const UNSORTED_CATEGORY_ID = 'e0868887';
type Category = TokenComponentCategory & { id: string };

export const isComponentCategoryId = (id: string) =>
  /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id) && id !== 'constructor' && id !== 'prototype';

export const componentCategoryReference = (id: string) => `categoryID:${id}` as const;

export function parseComponentCategoryReference(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('categoryID:')) return;
  const id = value.slice('categoryID:'.length);
  return isComponentCategoryId(id) ? id : undefined;
}

export function resolveComponentCategory(
  components: TokenComponentsSection,
  reference?: string,
): Category {
  const categories = components.categories ?? {};
  const id = parseComponentCategoryReference(reference);
  const key = id && Object.hasOwn(categories, id) ? id : UNSORTED_CATEGORY_ID;
  const record = categories[key];
  if (record) return { id: key, name: record.name, order: record.order };
  const last = Object.values(categories).reduce(
    (max, category) => Math.max(max, category.order),
    0,
  );
  return { id: UNSORTED_CATEGORY_ID, name: 'Unsorted', order: last + 1 };
}

/** A missing collection in a legacy project must never make a component disappear. */
export function resolveComponentCategories(components: TokenComponentsSection): Category[] {
  const keys = new Set([...Object.keys(components.categories ?? {}), UNSORTED_CATEGORY_ID]);
  return Array.from(keys, (id) =>
    resolveComponentCategory(components, componentCategoryReference(id)),
  ).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, 'en'));
}
