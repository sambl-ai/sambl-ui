import { resolveComponentCategory } from '../component-categories';
import type { TokenComponentsSection } from '../contracts';
import { legacyCategoryIds, migrateComponentCategories } from '../migration';
import type { UiCodeReferenceSnapshot } from './ui-code-reference.types';

/** Older ZIP pairs and standalone references carry the registry key on each entry. */
export function migrateReferenceCategories(
  snapshot: UiCodeReferenceSnapshot,
  source?: TokenComponentsSection,
): UiCodeReferenceSnapshot {
  if (!Array.isArray(snapshot.components)) return snapshot;
  // Older exports omitted the entire category column for an implicit registry.
  if (
    source &&
    source.categories === undefined &&
    snapshot.components.every((row) => row && !Object.hasOwn(row, 'category'))
  ) {
    const migrated = migrateComponentCategories(source);
    if (migrated.categories) {
      const category = resolveComponentCategory(migrated);
      return { ...snapshot, components: snapshot.components.map((row) => ({ ...row, category })) };
    }
  }
  // An unused registry entry can still reserve an ID during collision resolution.
  const keys = source?.categories
    ? Object.keys(source.categories)
    : [...new Set(snapshot.components.flatMap((row) => (row?.category ? [row.category.id] : [])))];
  const ids = legacyCategoryIds(keys);
  if (!ids.size) return snapshot;
  return {
    ...snapshot,
    components: snapshot.components.map((row) => {
      if (!row?.category) return row;
      const id = ids.get(row.category.id);
      return id ? { ...row, category: { ...row.category, id } } : row;
    }),
  };
}

/** Preserve the shape of portable snapshots for older contracts without a registry. */
export function referenceCategory(components: TokenComponentsSection, reference?: string) {
  return components.categories ? { category: resolveComponentCategory(components, reference) } : {};
}

// A library-only export follows the project recipe that supplies its section.
// A real project recipe with the same name always takes precedence in the snapshot.
const sharedOwner = new Map([
  ['field', 'field-shell'],
  ['character-count', 'field-shell'],
  ['board', 'main-layout'],
  ['box', 'main-layout'],
  ['flex', 'main-layout'],
  ['vstack', 'main-layout'],
  ['hstack', 'main-layout'],
  ['fullscreen', 'dialog-surface'],
  ['typography', 'semantic-text'],
]);
const itemOwner = new Map([
  ['dropdown', 'select-item'],
  ['icon', 'rich-icon'],
  ['shape', 'rich-icon'],
  ['image', 'rich-icon'],
]);

export function libraryCategory(components: TokenComponentsSection, name: string) {
  const shared = sharedOwner.get(name);
  const item = itemOwner.get(name);
  const recipe = shared ? components.shared?.[shared] : item && components.items[item];
  return referenceCategory(components, recipe ? recipe.category : undefined);
}
