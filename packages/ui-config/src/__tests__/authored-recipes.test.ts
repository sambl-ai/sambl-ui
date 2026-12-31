import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig } from '..';
import type { PandaSlotRecipe } from '../internal/recipes';

const recipeFrom = (
  result: ReturnType<typeof compileUiConfig>,
  exportName: string,
): PandaSlotRecipe => {
  const source = result.files['sambl/preset.ts'];
  if (!source) throw new Error('Missing generated Panda preset');
  const start = source.indexOf('{');
  const end = source.lastIndexOf(' as const;');
  const preset = JSON.parse(source.slice(start, end)) as {
    theme: { extend: { slotRecipes: Record<string, PandaSlotRecipe> } };
  };
  const recipe = preset.theme.extend.slotRecipes[exportName];
  if (!recipe) throw new Error(`Missing recipe ${exportName}`);
  return recipe;
};

describe('authored-only component recipes', () => {
  it('drives accordion disclosure styling from the real Ark open state', () => {
    const result = compileUiConfig(createDefaultTokenContract());
    const accordionButton = recipeFrom(result, 'accordionButton');
    const iconStyles = JSON.stringify(accordionButton.base.icon);

    expect(iconStyles).toContain('[data-state=\\"open\\"] &');
    expect(iconStyles).not.toContain('data-expanded');
  });

  it('compiles structural slots, variants and defaults without contract token leaves', () => {
    const contract = createDefaultTokenContract();
    const config = {
      components: {
        'test-board': {
          base: { root: { display: 'grid' }, cell: { minWidth: '1px' } },
          slots: { item: 'cell' },
          variants: {
            density: {
              compact: { root: { gap: '4px' } },
              spacious: { root: { gap: '12px' } },
            },
          },
          defaultVariants: { density: 'compact' },
        },
        'shared-test-shape': {
          base: { root: { color: 'var(--colors-core-palette-neutral-100)' } },
          variants: { kind: { circle: { root: { borderRadius: '50%' } } } },
          defaultVariants: { kind: 'circle' },
        },
      },
    };
    const before = JSON.stringify({ contract, config });

    const result = compileUiConfig(contract, config);

    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    expect(JSON.stringify({ contract, config })).toBe(before);
    expect(result.metadata.recipes).toContainEqual({
      component: 'test-board',
      section: 'items',
      slots: ['cell', 'root'],
      variants: { density: ['compact', 'spacious'] },
    });
    expect(result.metadata.recipes).toContainEqual({
      component: 'test-shape',
      section: 'shared',
      slots: ['root'],
      variants: { kind: ['circle'] },
    });
    const board = recipeFrom(result, 'testBoard');
    expect(board.base.root?.display).toBe('grid');
    expect(board.base.cell?.minWidth).toBe('1px');
    expect(board.variants.density?.spacious?.root?.gap).toBe('12px');
    expect(board.defaultVariants.density).toBe('compact');
    expect(recipeFrom(result, 'sharedTestShape').base.root?.color).toBe(
      'var(--colors-core-palette-neutral-100)',
    );
    expect(result.files['sambl/system.ts']).toContain('"test-board": adapt(pandaRecipes.testBoard');
    expect(result.files['sambl/system.ts']).toContain(
      '"shared-test-shape": adapt(pandaRecipes.sharedTestShape',
    );
    expect(result.files['sambl/recipe-types.ts']).toContain(
      '"test-board": {\n    "density"?: "compact" | "spacious";',
    );
    expect(result.files['sambl/recipe-types.ts']).toContain(
      '"shared-test-shape": {\n    "kind"?: "circle";',
    );
  });

  it('does not duplicate contract recipes and rejects generated export collisions', () => {
    const contract = createDefaultTokenContract();
    const existing = compileUiConfig(contract, {
      components: { button: { base: { root: { outline: 'none' } } } },
    });
    expect(
      existing.metadata.recipes.filter((recipe) => recipe.component === 'button'),
    ).toHaveLength(1);

    const collision = compileUiConfig(contract, {
      components: { 'collision-shape': {}, collisionShape: {} },
    });
    expect(collision.files).toEqual({});
    expect(collision.diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'SCHEMA_INVALID',
        path: 'config.components.collisionShape',
        severity: 'error',
      }),
    );
  });
});
