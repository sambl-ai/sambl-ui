import { describe, expect, it } from 'vitest';
import { compileTokenContractPreview, createDefaultTokenContract, getTokenAtPath } from '..';
import palette from './fixtures/palette-approved-oct20.json' with { type: 'json' };

// Exact RGB pairs transcribed from kit-token-and-typography-handoff-2026-10-20.md.
// The original Figma audit is a historical source; this test does not claim a fresh live readback.
describe('accepted October 20 starter tokens', () => {
  it('uses all 65 approved palette pairs without a separate alpha inventory', () => {
    const contract = createDefaultTokenContract();
    for (const [row, values] of Object.entries(palette)) {
      for (const [step, [light, dark]] of Object.entries(values)) {
        expect(getTokenAtPath(contract, `core.palette.${row}.${step}`)).toMatchObject({
          type: 'modes',
          value: { collection: 'theme', valueType: 'color', values: { light, dark } },
        });
      }
    }
    expect(contract.metadata ?? {}).not.toHaveProperty('paletteAlphaHelpers');
  });

  it('keeps the authored Switch inset and renames only the Semantic Text axis', () => {
    const contract = createDefaultTokenContract();
    for (const [size, padding] of [
      ['400', '25'],
      ['500', '25'],
      ['600', '50'],
    ]) {
      expect(getTokenAtPath(contract, `components.items.switch.size.${size}.root.padding`)).toEqual(
        {
          type: 'number',
          value: `{core.space.${padding}}`,
        },
      );
    }
    for (const section of ['shared', 'items'] as const) {
      const text = contract.components[section]?.['semantic-text'];
      expect(text?.dimensionOrder).toEqual(['variant']);
      expect(text?.dimensions?.variant).toHaveLength(16);
      expect(text?.dimensions?.style).toBeUndefined();
    }
    expect(
      getTokenAtPath(contract, 'components.shared.base-component.size.400.label.style'),
    ).toMatchObject({ value: 'compact' });
  });

  it('updates used alpha helpers with their source without duplicate variables', () => {
    const contract = createDefaultTokenContract();
    contract.core.palette.brand['700'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { light: '#123456', dark: '#654321' },
      },
    };
    const preview = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['core.palette.brand.700'] },
    });
    expect(preview.diagnostics).toEqual([]);
    const plans = preview.plan.variablesPlan ?? [];
    const helpers = plans.filter((plan) => plan.figmaOnly);
    expect(helpers.find((plan) => plan.variableName === 'palette/brand/700/20')).toMatchObject({
      valuesByMode: {
        light: { type: 'color', r: 18 / 255, g: 52 / 255, b: 86 / 255, a: 0.2 },
      },
    });
    expect(helpers.every((plan) => plan.dependencyPaths.includes('core.palette.brand.700'))).toBe(
      true,
    );
    expect(new Set(plans.map((plan) => `${plan.collectionName}/${plan.variableName}`)).size).toBe(
      plans.length,
    );
  });

  it('generates an alpha helper only while at least one token references it', () => {
    const contract = createDefaultTokenContract();
    const helperPlans = () => {
      const preview = compileTokenContractPreview({ contract });
      expect(preview.diagnostics).toEqual([]);
      return preview.plan.variablesPlan?.filter(
        (plan) => plan.variableName === 'palette/neutral/999/90',
      );
    };
    expect(helperPlans()).toEqual([]);
    const consumer = {
      type: 'color' as const,
      value: { color: '{core.palette.neutral.999}' as const, alpha: 0.9 },
    };
    contract.semantic['alpha-audit-first'] = consumer;
    contract.semantic['alpha-audit-second'] = consumer;
    expect(helperPlans()).toHaveLength(1);
    delete contract.semantic['alpha-audit-first'];
    expect(helperPlans()).toHaveLength(1);
    delete contract.semantic['alpha-audit-second'];
    expect(helperPlans()).toEqual([]);
  });
});
