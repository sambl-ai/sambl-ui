import { describe, expect, it } from 'vitest';
import { compileFigmaComponentKit, createDefaultTokenContract } from '..';
import type { FigmaKitLayer } from '../figma-kit';

const flatten = (layer: FigmaKitLayer): FigmaKitLayer[] => [
  layer,
  ...(layer.children ?? []).flatMap(flatten),
];
const contract = createDefaultTokenContract();
const plan = compileFigmaComponentKit(contract);
const source = plan.families.filter((f) => f.source);
const all = [...source, ...(plan.dependencies ?? [])];
describe('Sambl UI Kit source templates', () => {
  it('keeps the observed component set matrices including sparse states', () => {
    expect(Object.fromEntries(source.map((f) => [f.name, f.variants.length]))).toEqual({
      Accordion: 2,
      'Breadcrumbs.Item': 9,
      Breadcrumbs: 1,
      Chips: 2,
      'Chips.Item': 96,
      'SegmentedControl.Item': 72,
      'List.Item': 3,
      Input: 48,
      Textarea: 48,
      Loader: 16,
      Markdown: 7,
      Modal: 1,
      NavBar: 1,
      NotificationProvider: 6,
      PasswordField: 96,
      PhoneField: 48,
      Popup: 1,
      'Progress.Root': 7,
      SearchField: 48,
      SegmentedControl: 20,
      'Select.CustomItem': 2,
      'Select.Item': 5,
      Separator: 6,
      Skeleton: 1,
      Slider: 21,
      Snackbar: 5,
      'Tabs.Trigger': 30,
      TabBar: 1,
      'TabBar.Group': 1,
      'TabBar.Item': 6,
      Tappable: 3,
      TextField: 48,
      TextareaField: 48,
      Toast: 1,
      Tooltip: 1,
      'Tooltip.Panel': 2,
    });
    expect(
      source.find((f) => f.name === 'Select.Item')?.variants.map((v) => v.axes),
    ).not.toContainEqual({ 'Is Selected': 'True', State: 'Disabled' });
  });
  it.each(all)('resolves native dependencies and slot references for $name', (f) => {
    const variantIds = new Set(all.flatMap((f) => f.variants.map((v) => v.sourceId)));
    const masters = new Set(all.map((f) => f.source?.id));

    const properties = f.source?.properties ?? {};
    for (const id of f.source?.requires ?? []) expect(masters.has(id)).toBe(true);
    const backed = new Set<string>();
    f.variants.forEach((v) => {
      expect(v.sourceId).toBeTruthy();
      for (const layer of flatten(v.root)) {
        if (layer.kind === 'instance') expect(variantIds.has(layer.source?.master)).toBe(true);
        for (const ref of Object.values(layer.source?.refs ?? {}))
          expect(properties[ref], `${f.name} ${ref}`).toBeDefined();
        if (layer.kind === 'slot') {
          const ref = layer.source?.refs?.slotContentId ?? '';
          expect(properties[ref]?.type).toBe('SLOT');
          backed.add(ref);
        }
      }
    });
    for (const [k, p] of Object.entries(properties)) {
      if (p.type === 'SLOT') expect(backed.has(k), `${f.name} ${k}`).toBe(true);
      if (p.type === 'INSTANCE_SWAP') expect(variantIds.has(String(p.defaultValue))).toBe(true);
    }
  });
  it('loads only the local dependency graph requested by a family', () => {
    const single = compileFigmaComponentKit(contract, { families: ['TextField'] });
    expect(single.families.map((f) => f.name)).toEqual(['TextField']);
    expect(single.dependencies?.map((f) => f.source?.id)).toContain('379:897');
    expect(single.dependencies?.map((f) => f.name)).not.toContain('Modal');
    const variant = single.families[0].variants[0];
    expect(variant.axes).toEqual({
      Size: '600',
      State: 'Default',
      'Semantic State': 'Valid',
      'Is Filled': 'False',
    });
    expect(variant.root.children?.map((c) => c.kind)).toEqual(['frame', 'instance', 'frame']);
    expect(variant.root.children?.[1].source?.master).toBe('379:657');
  });
});
