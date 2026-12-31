import { expect, it } from 'vitest';
import { createDefaultTokenContract, validateTokenContract } from '../..';
import {
  createUiCodeReferenceSnapshot,
  getUiCodeComponent,
  listUiCodeComponents,
  runUiCode,
  type UiCodeApiManifest,
  type UiCodeReferenceSnapshot,
} from '../../ui-code';

const api: UiCodeApiManifest = {
  schemaVersion: 1,
  components: {
    input: {
      exportName: 'Input',
      rootElement: 'div',
      parts: ['Root', 'AddonStart', 'AddonEnd', 'ClearTrigger'],
    },
    list: { exportName: 'List', parts: ['Root', 'Item', 'Item.Title'] },
    'segmented-control': {
      exportName: 'SegmentedControl',
      parts: ['Root', 'Item', 'Item.Label', 'Item.Control', 'Item.Content'],
    },
  },
};
function checkEdges(snapshot: UiCodeReferenceSnapshot) {
  const keys = snapshot.components.map((c) => `${c.section}.${c.name}`);
  expect(new Set(keys).size).toBe(keys.length);
  for (const node of snapshot.components) {
    for (const [forward, reverse] of [
      ['composes', 'usedBy'],
      ['usedBy', 'composes'],
    ] as const) {
      for (const edge of node[forward]) {
        const target = snapshot.components.find(
          (entry) => entry.section === edge.section && entry.name === edge.component,
        );
        expect(target?.[reverse]).toContainEqual({
          component: node.name,
          section: node.section,
          layer: edge.layer,
        });
      }
    }
  }
}
it('keeps a referenced List.Item as an internal node with a reverse edge, never an import', () => {
  const contract = createDefaultTokenContract();
  const list = contract.components.shared?.list;
  if (!list) throw new Error('Missing shared List');
  expect(list.layers.item.extends).toBe('components.items.list-item');
  expect(validateTokenContract(contract).issues).toEqual([]);
  const ref = createUiCodeReferenceSnapshot(contract, api);
  checkEdges(ref);
  expect(ref.components.find((node) => node.name === 'list-item')?.usedBy).toEqual([
    { layer: 'item', section: 'shared', component: 'list' },
  ]);
  expect(
    runUiCode({ schemaVersion: 1, action: 'context', component: 'list' }, ref).data,
  ).toMatchObject({ recipeParts: { 'items.list-item': 'List.Item' } });
  for (const action of ['context', 'code'] as const)
    expect(runUiCode({ schemaVersion: 1, action, component: 'list-item' }, ref).ok).toBe(false);
  expect(runUiCode({ schemaVersion: 1, action: 'search', query: 'list-item' }, ref).data).toEqual([
    expect.objectContaining({ name: 'list', matchedParts: ['Item'] }),
  ]);
});
it('preserves nested recipe keys across sections and projected root families', () => {
  const contract = createDefaultTokenContract();
  const items = contract.components.items;
  items.button.layers.root.extends = '{components.items.list-item}';
  items['list-item'].layers.root.extends = 'components.items.progress-bar';
  items['progress-bar'].layers.root.extends = '{components.shared.cell-addon}';
  expect(validateTokenContract(contract).issues).toEqual([]);
  const ref = createUiCodeReferenceSnapshot(contract);
  checkEdges(ref);
  expect(
    ref.components.filter((node) =>
      ['list-item', 'progress-bar', 'progress', 'cell-addon'].includes(node.name),
    ),
  ).toHaveLength(4);
  expect(
    runUiCode(
      { schemaVersion: 1, action: 'search', query: 'SegmentedControl.Item.Label' },
      createUiCodeReferenceSnapshot(contract, api),
    ).data,
  ).toMatchObject([{ name: 'segmented-control', matchedParts: ['Item.Label'] }]);
});

it('resolves qualified part queries with the installed API or portable snapshot', () => {
  const contract = createDefaultTokenContract();
  const snapshot = createUiCodeReferenceSnapshot(contract, api);
  for (const [query, name, part] of [
    ['List.Item', 'list', 'Item'],
    ['List.Item.Title', 'list', 'Item.Title'],
    ['SegmentedControl.Item.Label', 'segmented-control', 'Item.Label'],
    ['Input.AddonStart', 'input', 'AddonStart'],
  ]) {
    const viaCli = runUiCode({ schemaVersion: 1, action: 'search', query }, snapshot);
    expect(viaCli.data).toMatchObject([{ name, matchedParts: [part] }]);
    expect(listUiCodeComponents(contract, query, api)).toEqual(viaCli.data);
    expect(listUiCodeComponents(snapshot, query)).toEqual(viaCli.data);
  }
  expect(listUiCodeComponents(snapshot, 'SegmentedControl.Item.Missing')).toEqual([]);
});

it('prefers items independently of row order and respects an explicit section for every action', () => {
  const contract = createDefaultTokenContract();
  const shared = contract.components.shared;
  if (!shared) throw new Error('Missing shared recipes');
  shared.input = {
    ...structuredClone(contract.components.items.input),
    size: { '400': {}, '123': {} },
  };
  const ref = createUiCodeReferenceSnapshot(contract, api);
  const reverse = { ...ref, components: [...ref.components].reverse() };
  for (const source of [ref, reverse]) {
    expect(listUiCodeComponents(source, 'input')).toEqual(
      listUiCodeComponents(contract, 'input', api),
    );
    for (const section of [undefined, 'items', 'shared'] as const) {
      const size = section === 'shared' ? '400' : '600';
      const request = {
        schemaVersion: 1,
        query: 'input',
        component: 'input',
        section,
        selection: { size },
      } as const;
      const row = { section: section ?? 'items' };
      expect(runUiCode({ ...request, action: 'search' }, source).data).toMatchObject([row]);
      expect(runUiCode({ ...request, action: 'context' }, source).data).toMatchObject(row);
      expect(runUiCode({ ...request, action: 'code' }, source).data).toMatchObject({
        selection: { size },
      });
    }
  }
});
it('retains chip styling and product recipe identities without exposing standalone JSX owners', () => {
  const contract = createDefaultTokenContract();
  const snapshot = createUiCodeReferenceSnapshot(contract, {
    schemaVersion: 1,
    components: {
      chips: { exportName: 'Chips', parts: ['Root', 'Items', 'Item'] },
      field: { exportName: 'Field', parts: ['Root', 'Control'] },
    },
  });
  for (const key of [
    'chip',
    'field-shell',
    'text-field',
    'textarea-field',
    'phone-field',
    'password-field',
    'search-field',
  ]) {
    expect(snapshot.components.some((c) => c.name === key)).toBe(true);
    expect(runUiCode({ schemaVersion: 1, action: 'code', component: key }, snapshot).ok).toBe(
      false,
    );
    expect(listUiCodeComponents(snapshot, key)[0]?.name).toBe(key === 'chip' ? 'chips' : 'field');
  }
  const group = snapshot.components.find((c) => c.name === 'chips');
  expect(group?.dimensionValues.intent).toEqual(contract.components.items.chip.dimensions?.intent);
  expect(group?.publicProps?.intent).toBeUndefined();
  expect(group?.partProps?.Item.intent.values).toEqual(group?.dimensionValues.intent);
});

it.each([
  [false, false],
  [true, false],
  [false, true],
])('omits empty Item axes and retains disabled (size %s, intent %s)', (size, intent) => {
  const contract = createDefaultTokenContract();
  const recipe = { layers: { root: {} }, size: { base: {} }, theme: { default: { base: {} } } };
  const disabled = { type: 'boolean' as const, values: ['true', 'false'] };
  const snapshot = createUiCodeReferenceSnapshot(
    {
      ...contract,
      components: {
        items: {
          chips: recipe,
          chip: {
            ...recipe,
            ...(size ? { size: { base: {}, 400: {} } } : {}),
            ...(intent ? { dimensions: { intent: ['brand'] } } : {}),
          },
        },
      },
    },
    {
      schemaVersion: 1,
      components: {
        chips: {
          exportName: 'Chips',
          parts: ['Root', 'Items', 'Item'],
          partProps: { Item: { disabled } },
        },
      },
    },
  );
  expect(snapshot.components.find((c) => c.name === 'chips')?.partProps?.Item).toEqual({
    disabled,
    ...(size ? { size: { values: ['400'] } } : {}),
    ...(intent ? { intent: { values: ['brand'] } } : {}),
  });
});

it('rejects a contract axis that would write a string to a public boolean prop', () => {
  const contract = createDefaultTokenContract();
  const button = contract.components.items.button;
  button.dimensions = { ...button.dimensions, disabled: ['no', 'yes'] };
  button.dimensionOrder = [...(button.dimensionOrder ?? []), 'disabled'];
  const model = createUiCodeReferenceSnapshot(contract, {
    schemaVersion: 1,
    components: {
      button: {
        exportName: 'Button',
        parts: ['Root', 'Content'],
        props: { disabled: { type: 'boolean', values: ['true', 'false'] } },
      },
    },
  });
  const result = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: 'button',
      selection: { dimensions: { disabled: 'no' } },
    },
    model,
  );
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result.diagnostics)).toContain('boolean Button prop');
});

it('keeps shared and child-only selectors out of the supported Chips intent subset', () => {
  const contract = createDefaultTokenContract();
  const { items, shared } = contract.components;
  if (!shared) throw Error('Missing shared contract');
  shared.chips = { layers: { root: {} }, size: { compact: {}, large: {} } };
  const chip = items.chip;
  chip.dimensions = { ...chip.dimensions, variant: ['minimal', 'standard'] };
  chip.dimensionOrder = [...(chip.dimensionOrder ?? []), 'variant'];
  const selector = 'variant=minimal|interaction=disabled';
  chip.states = { ...chip.states, [selector]: { root: { gap: { type: 'number', value: 8 } } } };
  const group = items.chips;
  group.dimensions = { intent: ['brand'] };
  group.dimensionOrder = ['intent'];
  expect(validateTokenContract(contract).issues.filter((i) => i.severity === 'error')).toEqual([]);
  const manifest: UiCodeApiManifest = {
    schemaVersion: 1,
    components: { chips: { exportName: 'Chips', parts: ['Root', 'Items', 'Item'] } },
  };
  const snapshot = createUiCodeReferenceSnapshot(contract, manifest);
  const read = (name: string, section = 'items') =>
    snapshot.components.find((row) => row.name === name && row.section === section);
  expect(read('chip')?.stateSelectors).toContain(selector);
  expect(read('chips', 'shared')).toMatchObject({
    dimensionValues: {},
    sizes: ['compact', 'large'],
    stateSelectors: [],
    stateGroups: {},
  });
  expect(read('chips', 'shared')?.partProps?.Item?.intent).toBeUndefined();
  expect(read('chips')?.dimensionValues.intent).toEqual(['brand']);
  expect(read('chips')?.partProps?.Item.intent.values).toEqual(['brand', 'neutral']);
  expect(read('chips')?.stateSelectors).not.toContain(selector);
  expect(read('chips')?.stateSelectors.some((key) => key.includes('intent=neutral'))).toBe(false);
  expect(read('chips')?.stateSelectors).toContain('intent=brand|selection=selected');
  for (const component of snapshot.components)
    expect(Object.values(component.stateGroups)).not.toContainEqual([]);
  expect(getUiCodeComponent(contract, 'chips')?.stateSelectors).toEqual(
    read('chips')?.stateSelectors,
  );
  expect(
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'chips',
        section: 'shared',
        selection: { size: 'compact' },
      },
      snapshot,
    ),
  ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  const code = (intent: string, item: string) =>
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'chips',
        selection: { dimensions: { intent }, partProps: { Item: { intent: item } } },
      },
      snapshot,
    );
  expect(code('group', 'neutral').ok).toBe(false);
  expect(code('neutral', 'neutral').ok).toBe(false);
  expect(code('brand', 'neutral').ok).toBe(true);
  expect(code('brand', 'group').ok).toBe(false);
  for (const candidate of [items.chip, items.chips]) {
    candidate.dimensions = { ...candidate.dimensions, intent: ['brand', 'group'] };
    expect(
      validateTokenContract(contract).issues.some((i) => i.message.includes('brand or neutral')),
    ).toBe(true);
    expect(() => createUiCodeReferenceSnapshot(contract, manifest)).toThrow(/brand or neutral/);
    candidate.dimensions = { ...candidate.dimensions, intent: ['brand', 'neutral'] };
  }
});
