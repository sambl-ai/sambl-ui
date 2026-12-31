import { expect, it } from 'vitest';
import {
  createDefaultTokenContract,
  createUiCodeReferenceSnapshot,
  type UiCodeApiManifest,
  UNSORTED_CATEGORY_ID,
} from '..';
import { migrateReferenceCategories, runUiCode } from '../ui-code';

const api: UiCodeApiManifest = {
  schemaVersion: 1,
  components: {
    field: { exportName: 'Field', parts: ['Control'] },
    'character-count': { exportName: 'CharacterCount', parts: [] },
    'custom-kit': { exportName: 'CustomKit', parts: [] },
  },
};
it('uses project IDs and display order for native recipes and public families backed by shared layers', () => {
  const contract = createDefaultTokenContract();
  const { categories, items } = contract.components;
  if (!categories) throw new Error('Expected starter categories');
  categories['0ae037f8'] = { name: 'Формы', order: 20 };
  categories[UNSORTED_CATEGORY_ID].name = 'Без группы';
  delete items.button.category;
  const { components } = createUiCodeReferenceSnapshot(contract, api);
  const category = (name: string) => components.find((c) => c.name === name)?.category;
  for (const name of ['field', 'character-count', 'input', 'inline-input', 'textarea']) {
    expect(category(name)).toEqual({ id: '0ae037f8', name: 'Формы', order: 20 });
  }
  expect(category('button')).toEqual({ id: UNSORTED_CATEGORY_ID, name: 'Без группы', order: 10 });
  expect(category('custom-kit')).toEqual(category('button'));
  expect(category('progress')).toMatchObject({ id: '272addb3' });
  expect(category('select')).toMatchObject({ id: '9946bae9' });
  expect(category('tabs')).toMatchObject({ id: 'b6542d0f' });
});

it('reads old portable category IDs without changing the original reference', () => {
  const snapshot = createUiCodeReferenceSnapshot(createDefaultTokenContract(), api);
  const field = snapshot.components.find((row) => row.name === 'field');
  if (!field?.category) throw new Error('Missing field category');
  for (const row of snapshot.components)
    if (row.category?.id === '0ae037f8') row.category.id = 'category:fields';
  const migrated = migrateReferenceCategories(snapshot);
  expect(migrated.components.find((row) => row.name === 'field')?.category?.id).toBe('0ae037f8');
  expect(
    runUiCode({ schemaVersion: 1, action: 'context', component: 'field' }, snapshot),
  ).toMatchObject({
    ok: true,
    data: { category: { id: '0ae037f8', name: 'Fields' } },
  });
  expect(field.category.id).toBe('category:fields');
});

it('reserves IDs from unused registry rows when migrating an archived reference', () => {
  const contract = createDefaultTokenContract();
  const { categories, items, shared } = contract.components;
  if (!categories) throw new Error('Missing starter categories');
  categories['category:fields'] = { name: 'Imported', order: 11 };
  for (const entry of [...Object.values(items), ...Object.values(shared ?? {})])
    if (entry.category === 'categoryID:0ae037f8') entry.category = 'category:fields';
  const expected = createUiCodeReferenceSnapshot(contract, api);
  const legacy = structuredClone(expected);
  for (const row of legacy.components)
    if (row.category?.id === '0ae037f8-2') row.category.id = 'category:fields';
  expect(legacy.components.some((row) => row.category?.id === 'category:fields')).toBe(true);
  expect(migrateReferenceCategories(legacy, contract.components)).toEqual(expected);
});
