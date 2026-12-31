import { expect, it } from 'vitest';
import {
  componentCategoryReference,
  createDefaultTokenContract,
  createUiCodeReferenceSnapshot,
  getTokenAtPath,
  migrateComponentCategories,
  normalizeTokenContract,
  resolveComponentCategories,
  resolveComponentCategory,
  type TokenContractV1,
  UNSORTED_CATEGORY_ID,
  validateTokenContract,
} from '..';

const legacy = (): TokenContractV1 => ({
  schemaVersion: 1,
  core: { palette: {} },
  semantic: {},
  modeCollections: {},
  components: { items: { box: { layers: { root: {} }, size: {}, theme: {} } } },
});
it('normalizes older projects without mutating them and preserves the reserved identity on rename', () => {
  const source = legacy();
  expect(validateTokenContract(source).valid).toBe(true);
  expect(resolveComponentCategories(source.components)).toEqual([
    { id: UNSORTED_CATEGORY_ID, name: 'Unsorted', order: 1 },
  ]);
  const project = normalizeTokenContract(source);
  expect(source.components.categories).toBeUndefined();
  project.components.categories = {
    [UNSORTED_CATEGORY_ID]: { name: 'Другие', order: 7 },
    '89cebb65': { name: 'Fields', order: 1 },
  };
  expect(resolveComponentCategories(project.components).map((entry) => entry.name)).toEqual([
    'Fields',
    'Другие',
  ]);
  expect(
    resolveComponentCategory(project.components, project.components.items.box.category),
  ).toEqual({ id: UNSORTED_CATEGORY_ID, name: 'Другие', order: 7 });
  expect(resolveComponentCategory(project.components, 'categoryID:missing').id).toBe(
    UNSORTED_CATEGORY_ID,
  );
  expect(validateTokenContract(project).issues).toEqual([]);
});
it('migrates an explicit legacy default even in a project without a registry', () => {
  const source = legacy();
  source.components.items.box.category = 'category:unsorted';
  const { components } = normalizeTokenContract(source);
  expect(components.items.box.category).toBe('categoryID:e0868887');
  expect(components.categories).toEqual({ [UNSORTED_CATEGORY_ID]: { name: 'Unsorted', order: 1 } });
});
it('migrates legacy items, shared assignments and renamed Unsorted deterministically', () => {
  const source = legacy();
  source.components.categories = {
    'category:unsorted': { name: 'Прочие', order: 1 },
    'category:fields': { name: 'Поля ввода', order: 9 },
  };
  source.components.items.box.category = 'category:fields';
  source.components.shared = {
    outer: { layers: { root: {} }, size: {}, category: 'category:unsorted' },
  };
  const project = normalizeTokenContract(source);
  expect(project.components.categories).toEqual({
    [UNSORTED_CATEGORY_ID]: { name: 'Прочие', order: 1 },
    '0ae037f8': { name: 'Поля ввода', order: 9 },
  });
  expect(project.components.items.box.category).toBe('categoryID:0ae037f8');
  expect(project.components.shared?.outer.category).toBe('categoryID:e0868887');
  expect(source.components.items.box.category).toBe('category:fields');
  expect(validateTokenContract(project).issues).toEqual([]);
  expect(createUiCodeReferenceSnapshot(source)).toEqual(createUiCodeReferenceSnapshot(project));
  expect(normalizeTokenContract(JSON.parse(JSON.stringify(project)))).toEqual(project);
  expect(migrateComponentCategories(source.components)).toEqual(project.components);
});

it('preserves existing opaque keys when legacy IDs collide during migration', () => {
  const source = legacy();
  source.components.categories = {
    '0ae037f8': { name: 'Keep', order: 1 },
    'category:fields': { name: 'Legacy', order: 2 },
    'category:unsorted': { name: 'Other', order: 3 },
  };
  source.components.items.box.category = 'category:fields';
  const project = normalizeTokenContract(source);
  expect(project.components.categories?.['0ae037f8'].name).toBe('Keep');
  expect(project.components.categories?.['0ae037f8-2'].name).toBe('Legacy');
  expect(project.components.items.box.category).toBe('categoryID:0ae037f8-2');
  expect(validateTokenContract(project).issues).toEqual([]);
});

it.each([
  '0ae037f8',
  'category:fields',
  'categoryID:',
  'categoryID:missing',
  'categoryID:0ae037f8.extra',
])(
  'rejects a malformed or unresolvable assignment %s against a canonical registry',
  (reference) => {
    const project = normalizeTokenContract(legacy());
    project.components.items.box.category = reference;
    expect(validateTokenContract(project).issues).toMatchObject([
      { code: 'REF_NOT_FOUND', path: 'components.items.box.category' },
    ]);
  },
);
it('diagnoses bad category keys and references, deleted Unsorted, duplicate order, and blank Figma names', () => {
  const source = legacy();
  source.components.categories = {
    'categoryID:wrong': { name: '', order: 0 },
    '12ab': { name: 'A', order: 2 },
    '90de': { name: 'B', order: 2 },
  };
  source.components.items.box.category = 'categoryID:gone';
  source.components.items.box.layers.root.figmaNaming = '   ';
  expect(validateTokenContract(source).issues.map((issue) => issue.path)).toEqual(
    expect.arrayContaining([
      'components.categories',
      'components.categories.categoryID:wrong',
      'components.categories.categoryID:wrong.name',
      'components.categories.categoryID:wrong.order',
      'components.categories.90de.order',
      'components.items.box.category',
      'components.items.box.layers.root.figmaNaming',
    ]),
  );
});
it('keeps Figma names separate from token keys and composes reusable masters in the starter', () => {
  const contract = createDefaultTokenContract();
  const { components } = contract;
  expect(resolveComponentCategories(components).map((item) => item.name)).toEqual([
    'Actions',
    'Fields',
    'Selection',
    'Navigation',
    'Content',
    'Rows & Lists',
    'Status',
    'Overlays',
    'Layout',
    'Unsorted',
  ]);
  expect(components.categories?.bc111996).toEqual({ name: 'Content', order: 5 });
  for (const item of [
    ...Object.values(components.items),
    ...Object.values(components.shared ?? {}),
  ]) {
    const { id } = resolveComponentCategory(components, item.category);
    expect(item.category).toBe(componentCategoryReference(id));
  }
  expect(components.shared?.['field-shell'].layers.root.figmaNaming).toBe('Field Wrapper');
  for (const [owner, layer, child] of [
    ['chips', 'item', 'chip'],
    ['segmented-control', 'item', 'segment'],
    ['breadcrumbs', 'item', 'breadcrumb'],
    ['tab-bar', 'group', 'tab-bar-group'],
    ['tab-bar-group', 'item', 'tab-bar-item'],
    ['tooltip', 'content', 'tooltip-content'],
  ])
    expect(components.items[owner].layers[layer].extends).toBe(`components.items.${child}`);
  expect(components.items.input.layers.addon).toEqual({});
  for (const size of ['400', '500', '600']) {
    const root = getTokenAtPath(contract, `components.shared.input.size.${size}.root.gap`);
    expect(root?.type).toBe('number');
    expect(getTokenAtPath(contract, `components.shared.input.size.${size}.addon.gap`)).toEqual(
      root,
    );
    expect(components.items.input.size[size]).toMatchObject({
      addon: { gap: { value: `{components.shared.input.size.${size}.addon.gap}` } },
    });
  }
});
