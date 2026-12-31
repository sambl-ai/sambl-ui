import { createDefaultTokenContract, resolveComponentTokenStyles } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig } from '..';
import type { PandaSlotRecipe } from '../internal/recipes';

type Preset = { theme: { extend: { slotRecipes: Record<string, PandaSlotRecipe> } } };

const readPreset = (source: string): Preset => {
  const start = source.indexOf('{');
  const end = source.lastIndexOf(' as const;');
  return JSON.parse(source.slice(start, end)) as Preset;
};

describe('full component layer composition', () => {
  it('resolves child anatomy and shares its recipe CSS without copying styles into the parent', () => {
    const contract = createDefaultTokenContract();
    contract.components.items['fixture-child'] = {
      dimensionOrder: [],
      dimensions: {},
      layers: { root: {}, label: {}, icon: {} },
      size: {
        sm: {
          root: { height: { type: 'number', value: 40 } },
          icon: { width: { type: 'number', value: 16 } },
        },
        lg: {
          root: { height: { type: 'number', value: 56 } },
          icon: { width: { type: 'number', value: 24 } },
        },
      },
      theme: {
        default: {
          base: {
            root: { 'background-color': { type: 'color', value: '#123456' } },
            label: { color: { type: 'color', value: '#FEDCBA' } },
          },
        },
      },
    };
    contract.components.items['fixture-parent'] = {
      dimensionOrder: [],
      dimensions: {},
      layers: {
        root: {},
        action: { extends: 'components.items.fixture-child' },
      },
      size: {
        sm: { root: { gap: { type: 'number', value: 8 } } },
        lg: { root: { gap: { type: 'number', value: 12 } } },
      },
      theme: {
        default: {
          base: {
            root: { 'border-width': { type: 'number', value: 1 } },
          },
        },
      },
    };

    const resolved = resolveComponentTokenStyles(contract, 'fixture-parent', { size: 'lg' });
    expect(resolved.issues).toEqual([]);
    expect(resolved.layers).toMatchObject({
      root: { gap: { value: 12 }, 'border-width': { value: 1 } },
      action: { height: { value: 56 }, 'background-color': { value: '#123456' } },
      'action.label': { color: { value: '#FEDCBA' } },
      'action.icon': { width: { value: 24 } },
    });
    expect(resolved.matchedRulePaths).toContain('components.items.fixture-child.size.lg');

    const compiled = compileUiConfig(contract);
    expect(compiled.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const preset = readPreset(compiled.files['sambl/preset.ts'] ?? '');
    const child = preset.theme.extend.slotRecipes.fixtureChild;
    const parent = preset.theme.extend.slotRecipes.fixtureParent;
    expect(child).toBeDefined();
    expect(parent).toBeDefined();
    expect(child?.slots).toEqual(['icon', 'label', 'root']);
    expect(parent?.slots).toEqual(['root']);
    expect(parent?.base).not.toHaveProperty('action');
    expect(parent?.base).not.toHaveProperty('action.label');
    expect(parent?.variants.size?.lg).not.toHaveProperty('action');
    expect(parent?.variants.size?.lg?.root).toHaveProperty('gap');
    expect(child?.variants.size?.lg?.root).toHaveProperty('height');

    expect(compiled.files['sambl/recipe-css/fixture-parent.ts']).not.toContain('"action"');
    expect(compiled.files['sambl/recipe-css/fixture-child.ts']).toContain('"icon"');
    expect(compiled.metadata.recipes).toContainEqual({
      component: 'fixture-parent',
      section: 'items',
      slots: ['root'],
      variants: { size: ['lg', 'sm'] },
      compositions: { action: 'fixture-child' },
    });
    expect(compiled.files['sambl/compositions.ts']).toContain(
      '"fixture-parent": {\n    "action": "fixture-child"\n  }',
    );
  });
});
