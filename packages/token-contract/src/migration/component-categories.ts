import { componentCategoryReference, UNSORTED_CATEGORY_ID } from '../component-categories';
import type { TokenComponentRuleMetadata, TokenComponentsSection } from '../contracts';
import { componentStructureIssue } from '../internal/component-structure';
import { isRecord } from '../internal/json';

const legacyUnsorted = 'category:unsorted';

// FNV-1a over the entire immutable legacy key, never the current display name.
function migratedId(key: string) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** The same project can be imported independently by the editor, CLI and reference viewer. */
export function legacyCategoryIds(keys: string[]) {
  const used = new Set([...keys, UNSORTED_CATEGORY_ID]);
  const ids = new Map<string, string>();
  for (const key of keys.filter((id) => /^category:[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)).sort()) {
    if (key === legacyUnsorted && !keys.includes(UNSORTED_CATEGORY_ID)) {
      ids.set(key, UNSORTED_CATEGORY_ID);
      continue;
    }
    const base = migratedId(key);
    let id = base;
    for (let index = 2; used.has(id); index++) id = `${base}-${index}`;
    ids.set(key, id);
    used.add(id);
  }
  return ids;
}

function migrateAssignments<T extends TokenComponentRuleMetadata>(
  entries: Record<string, T>,
  ids: Map<string, string>,
) {
  return Object.fromEntries(
    Object.entries(entries).map(([key, component]) => {
      const id = component.category && ids.get(component.category);
      return [key, id ? { ...component, category: componentCategoryReference(id) } : component];
    }),
  );
}

/** Convert only legacy registry entries and their assignments, preserving unrelated project data. */
export function migrateComponentCategories(
  components: TokenComponentsSection,
): TokenComponentsSection {
  if (componentStructureIssue(components)) return components;
  const { items, shared } = components;
  // Pre-registry projects could explicitly select the virtual Unsorted category.
  const implicitDefault =
    components.categories === undefined &&
    [items, shared].some((group) =>
      Object.values(group ?? {}).some((entry) => entry.category === legacyUnsorted),
    );
  const categories = implicitDefault
    ? { [legacyUnsorted]: { name: 'Unsorted', order: 1 } }
    : components.categories;
  if (!isRecord(categories)) return components;
  const ids = legacyCategoryIds(Object.keys(categories));
  if (!ids.size) return components;
  return {
    ...components,
    categories: Object.fromEntries(
      Object.entries(categories).map(([key, entry]) => [ids.get(key) ?? key, entry]),
    ),
    items: migrateAssignments(items, ids),
    ...(shared && { shared: migrateAssignments(shared, ids) }),
  };
}
