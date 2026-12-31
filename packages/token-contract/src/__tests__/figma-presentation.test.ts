import { describe, expect, it } from 'vitest';
import { compileFigmaComponentKit, createDefaultTokenContract } from '..';
import type { FigmaKitLayer } from '../figma-kit';

const contract = createDefaultTokenContract();
const plan = compileFigmaComponentKit(contract);
const all = [...plan.families, ...(plan.dependencies ?? [])];
const get = (recipe: string) => {
  const family = all.find((f) => f.recipe === recipe);
  if (!family) throw new Error(recipe);
  return family;
};
const layers = (node: FigmaKitLayer): FigmaKitLayer[] => [
  node,
  ...(node.children ?? []).flatMap(layers),
];

describe('project naming and composition', () => {
  it('uses stable public identifiers across all five field recipes', () => {
    expect(new Set(plan.families.map((f) => f.name)).size).toBe(plan.families.length);
    expect(
      plan.families
        .filter((f) => f.recipe.endsWith('-field'))
        .map((f) => f.name)
        .sort(),
    ).toEqual(['PasswordField', 'PhoneField', 'SearchField', 'TextField', 'TextareaField']);
    const wrapper = get('field-shell');
    expect(wrapper).toMatchObject({ figmaName: 'Field Wrapper', category: 'categoryID:0ae037f8' });
    expect(wrapper.variants).toHaveLength(12);
    expect(
      wrapper.variants.every((v) =>
        v.root.children?.some((l) => l.kind === 'slot' && l.name === 'Control'),
      ),
    ).toBe(true);
  });
  it.each(['PasswordField', 'PhoneField', 'SearchField', 'TextField', 'TextareaField'])(
    'keeps one complete shared wrapper for an isolated %s plan',
    (name) => {
      const filtered = compileFigmaComponentKit(contract, { families: [name] });
      expect(filtered.families.map((f) => f.name)).toEqual([name]);
      const wrapper = get('field-shell');
      expect(filtered.dependencies?.filter((f) => f.recipe === 'field-shell')).toEqual([wrapper]);
      expect(filtered.families[0].source?.requires).toContain(wrapper.source?.id);
    },
  );
  it.each([
    ['chips', 'chip'],
    ['segmented-control', 'segment'],
    ['breadcrumbs', 'breadcrumb'],
    ['tab-bar', 'tab-bar-group'],
    ['tab-bar-group', 'tab-bar-item'],
    ['💠 List', 'list-item'],
    ['tooltip', 'tooltip-content'],
    ['text-field', 'input'],
    ['textarea-field', 'textarea'],
  ])('uses a single local %s → %s native master', (owner, target) => {
    const parent = get(owner);
    const part = get(target);
    const ids = new Set(part.variants.map((v) => v.sourceId));
    expect(part.source?.id).toBeTruthy();
    expect(all.filter((f) => f.source?.id === part.source?.id)).toHaveLength(1);
    expect(parent.source?.requires).toContain(part.source?.id);
    for (const v of parent.variants)
      expect(
        layers(v.root).some(
          (l) =>
            l.kind === 'instance' && ids.has(l.source?.master) && l.figmaName === part.figmaName,
        ),
      ).toBe(true);
  });
  it('keeps positions, winning state bindings and native variant identities on filtered plans', () => {
    const part = get('segment');
    expect(part.variants).toHaveLength(72);
    expect(new Set(part.variants.map((v) => v.axes.Position))).toEqual(
      new Set(['Start', 'Middle', 'End']),
    );
    const chip = get('chip');
    expect(
      chip.variants.find(
        (v) =>
          v.axes.Size === '200' && v.axes.State === 'Hover' && v.axes['Is Selected'] === 'True',
      )?.root.bindings.fills.variableName,
    ).toContain('interaction/hover');
    const only = compileFigmaComponentKit(contract, { families: ['Chips'] });
    expect(only.dependencies?.find((f) => f.recipe === 'chip')).toEqual(chip);
    expect(only.families).toHaveLength(1);
  });
  it('resolves absent and deleted categories to the reserved ID and uses project layer overrides', () => {
    const c = createDefaultTokenContract();
    c.components.items.chip.layers.root.figmaNaming = 'Pill';
    c.components.items.chip.layers.label.figmaNaming = 'Caption';
    c.components.items.chips.layers.item.figmaNaming = 'Choice';
    delete c.components.items.chip.category;
    c.components.items.chips.category = 'categoryID:removed';
    const filtered = compileFigmaComponentKit(c, { families: ['Chips', 'Chips.Item'] });
    const [part, group] = filtered.families;
    expect(part).toMatchObject({
      name: 'Chips.Item',
      figmaName: 'Pill',
      category: 'categoryID:e0868887',
    });
    expect(group.category).toBe('categoryID:e0868887');
    expect(layers(part.variants[0].root).find((l) => l.name === 'Label')?.figmaName).toBe(
      'Caption',
    );
    expect(layers(group.variants[0].root).find((l) => l.kind === 'instance')?.figmaName).toBe(
      'Choice',
    );
    expect(filtered.categories?.map((c) => c.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
  it('names both input addon instances from the same layer while preserving their distinct masters', () => {
    const project = createDefaultTokenContract();
    const input = project.components.items.input;
    const shared = project.components.shared?.input;
    if (!shared) throw new Error('Shared input is missing');
    shared.layers.addon.figmaNaming = 'Adornment';
    input.category = 'categoryID:e0226930';
    for (const name of ['Adornment', 'Field action']) {
      if (name === 'Field action') input.layers.addon.figmaNaming = name;
      const filtered = compileFigmaComponentKit(project, { families: ['Input'] });
      const slots = filtered.families[0].variants[0].root.children?.filter((l) =>
        l.name.includes('Input Addon'),
      );
      expect(slots?.map((l) => l.figmaName)).toEqual([name, name]);
      expect(new Set(slots?.map((l) => l.source?.master)).size).toBe(2);
      expect(
        filtered.dependencies
          ?.filter((f) => f.recipe.includes('Input Addon'))
          .map((f) => f.category),
      ).toEqual(['categoryID:e0226930', 'categoryID:e0226930']);
    }
  });
  it('uses the shared addon gap on both sides and preserves the input root gap', () => {
    for (const side of ['Start', 'End'])
      for (const variant of get(`💠 Input Addon ${side}`).variants)
        expect(variant.root.bindings.itemSpacing.variableName).toBe(
          `shared-components/input/size/${variant.axes.Size}/addon/gap`,
        );
    for (const variant of get('input').variants)
      expect(variant.root.bindings.itemSpacing.variableName).toBe(
        `components/input/size/${variant.axes.Size}/root/gap`,
      );
  });
});
