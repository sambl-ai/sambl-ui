import { describe, expect, it } from 'vitest';
import {
  compileFigmaComponentKit,
  compileTokenContractPreview,
  createDefaultTokenContract,
  toFigmaApplyPlan,
} from '..';
import type { FigmaKitLayer } from '../figma-kit';

function flatten(layer: FigmaKitLayer): FigmaKitLayer[] {
  return [layer, ...(layer.children ?? []).flatMap(flatten)];
}
describe('native Figma component plan', () => {
  const contract = createDefaultTokenContract();
  const preview = compileTokenContractPreview({ contract });
  const kit = compileFigmaComponentKit(contract);
  const button = kit.families.find((f) => f.name === 'Button');
  it('maps exact public names and reports unimplemented recipes separately', () => {
    expect(kit.families.map((f) => f.name)).toEqual(
      expect.arrayContaining(['Button', 'Chips.Item', 'Input', 'FlexButton']),
    );
    expect(kit.unsupported).toEqual([]);
    expect([...kit.unsupported, ...kit.families.map((f) => f.recipe)].sort()).toEqual(
      Object.keys(contract.components.items).sort(),
    );
    expect(() => compileFigmaComponentKit(contract, { families: ['Кнопка'] })).toThrow(
      'unsupported',
    );
    expect(() => compileFigmaComponentKit(contract, { families: ['button'] })).toThrow(
      'unsupported',
    );
  });
  it('retains the design layers used to draw native editor states in Figma', () => {
    for (const [name, expected] of [
      ['Input', ['Placeholder', 'Value', '📱 Cursor', 'Mask', 'Content Wrapper']],
      ['Textarea', ['Placeholder', 'Value', '📱 Cursor', 'Content Wrapper']],
      ['InlineInput', ['Placeholder', 'Value']],
    ] as const) {
      const family = kit.families.find((entry) => entry.name === name);
      const names = family?.variants.flatMap((variant) =>
        flatten(variant.root).map((node) => node.name),
      );
      expect(names).toEqual(expect.arrayContaining([...expected]));
    }
  });
  it('uses the paragraph preset on links without a size axis', () => {
    const link = kit.families.find((f) => f.name === 'Link');
    expect(link?.variants.length).toBeGreaterThan(0);
    for (const variant of link?.variants ?? []) {
      expect(flatten(variant.root).find((layer) => layer.name === 'Text')?.textStyle).toBe(
        'semantic/paragraph-m/default',
      );
    }
  });
  it('keeps selection marks and switch geometry tied to their size and contrast roles', () => {
    const family = (name: string, size: string, state: string) =>
      kit.families
        .find((item) => item.name === name)
        ?.variants.find(
          (variant) => variant.axes.size === size && variant.axes[state] === 'checked',
        );
    for (const size of ['400', '500', '600']) {
      const radio = family('Radio', size, 'selection');
      const checkbox = family('Checkbox', size, 'selection');
      const radioIcon = radio?.root.children?.[0];
      const dot = radioIcon?.children?.[0];
      const check = checkbox?.root.children?.[0];
      expect(radioIcon?.kind).toBe('frame');
      expect(radioIcon?.bindings.width).toEqual(radioIcon?.bindings.height);
      expect(radioIcon?.bindings.width?.variableName).toContain(`/size/${size}/icon/size`);
      expect(dot).toMatchObject({ name: 'Dot', kind: 'ellipse' });
      expect(dot?.bindings.fill?.variableName).toContain('/icon/color');
      expect(check).toMatchObject({ name: 'Icon', kind: 'icon', icon: 'check' });
      expect(check?.bindings.width?.variableName).toContain(`/size/${size}/icon/size`);
      expect(check?.bindings.fill?.variableName).toContain('/icon/color');

      for (const activation of ['off', 'on']) {
        const toggle = kit.families
          .find((item) => item.name === 'Switch')
          ?.variants.find(
            (variant) =>
              variant.axes.size === size &&
              variant.axes.activation === activation &&
              variant.axes.interaction === 'default',
          );
        const children = toggle?.root.children;
        expect(children?.map((child) => child.name)).toEqual(['Knob']);
        expect(toggle?.root.bindings.strokeWeight).toBeDefined();
        expect(toggle?.root.bindings.paddingLeft).toBeDefined();
        expect(toggle?.root.bindings.paddingRight).toBeDefined();
        expect(children?.[0]?.bindings.width?.variableName).toContain(`/size/${size}/knob/size`);
        expect(children?.[0]?.bindings.fill?.variableName).toContain('/knob/background-color');
        expect(children?.[0]?.bindings.cornerRadius).toBeUndefined();
      }
    }
  });
  it('keeps each binding on the winning component token and label style', () => {
    const get = (state: string) =>
      button?.variants.find(
        (v) =>
          v.axes.intent === 'brand' &&
          v.axes.variant === 'primary' &&
          v.axes.size === '500' &&
          v.axes.interaction === state,
      )?.root;
    const root = get('default');
    if (!root) throw Error('Missing Button');
    const minSize = {
      collectionName: 'core',
      variableName: 'components/button/size/500/root/min-size',
    };
    expect(root.bindings).toMatchObject({
      minHeight: minSize,
      minWidth: minSize,
      fill: {
        collectionName: 'theme',
        variableName:
          'components/button/variants/variant/primary/intent/brand/layers/root/background-color',
      },
    });
    expect(get('hover')?.bindings.fill?.variableName).toContain('interaction/hover');
    expect(get('loading')?.children?.[0].name).toBe('Loader');
    expect(flatten(root).find((n) => n.name === 'Label')).toMatchObject({
      textProperty: 'Label',
      textStyle: 'compact/300/accent',
    });
    expect(
      flatten(root).filter(
        (n) => n.name.startsWith('Compensation') && n.visibleProperty === 'Has Label',
      ),
    ).toHaveLength(2);
    expect(flatten(root).find((n) => n.name === 'Compensation End')?.visibleProperty).toBe(
      'Has Icon Start',
    );
  });
  it('can resolve all native references using only this project plan', () => {
    const refs = new Set(
      preview.plan.variablesPlan?.map((v) => JSON.stringify([v.collectionName, v.variableName])),
    );
    const styles = new Set(preview.plan.textStylesPlan?.map((v) => v.styleName));
    const missing = new Set<string>();
    for (const { variants } of [...kit.families, ...(kit.dependencies ?? [])]) {
      expect(new Set(variants.map((v) => JSON.stringify(v.axes))).size).toBe(variants.length);
      for (const layer of variants.flatMap((v) => flatten(v.root))) {
        for (const variable of Object.values(layer.bindings)) {
          if (!refs.has(JSON.stringify([variable.collectionName, variable.variableName])))
            missing.add(variable.variableName);
        }
        if (layer.textStyle && !styles.has(layer.textStyle)) missing.add(layer.textStyle);
      }
    }
    expect([...missing]).toEqual([]);
  });
  it('emits the library only for a complete confirmed apply', () => {
    expect(toFigmaApplyPlan(preview).componentKitPlan).toBeUndefined();
    expect(
      toFigmaApplyPlan(preview, { operationIds: [] }, contract).componentKitPlan,
    ).toBeUndefined();
    const scoped = {
      ...preview,
      plan: { ...preview.plan, bindingManifestScope: 'scoped-patch' as const },
    };
    expect(toFigmaApplyPlan(scoped, undefined, contract).componentKitPlan).toBeUndefined();
    const tokenOnlyRepeat = { ...preview, plan: { ...preview.plan, applyOperations: [] } };
    expect(
      toFigmaApplyPlan(tokenOnlyRepeat, { operationIds: [] }, contract).componentKitPlan?.families
        .length,
    ).toBeGreaterThan(0);
    const complete = toFigmaApplyPlan(preview, undefined, contract);
    expect(
      complete.componentKitPlan?.families.find((f) => f.name === 'Button')?.variants.length,
    ).toBe(button?.variants.length);
  });
  it('follows project-specific sizes and rejects missing selections', () => {
    const modified = createDefaultTokenContract();
    delete modified.components.items.button.size['500'];
    const plan = compileFigmaComponentKit(modified, { families: ['Button'] });
    expect(plan.families).toHaveLength(1);
    expect(plan.families[0].variants.some((v) => v.axes.size === '500')).toBe(false);
  });
});
