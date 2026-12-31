import { expect, it } from 'vitest';
import { css as buttonCss } from '../../generated/recipe-css/button';
import { createStaticRecipe } from '../static-recipe';

it('selects base, variant, and matching compound classes from compiled templates', () => {
  const recipe = createStaticRecipe(buttonCss, ['size', 'variant', 'intent'], {
    size: ['600', '700'],
    variant: ['primary', 'secondary'],
    intent: ['brand', 'negative'],
  });

  const defaults = recipe();
  expect(defaults.root).toContain('button__root');
  expect(defaults.root).toContain('button__root--size_700');
  expect(defaults.root).toContain('button__root--compound_0');

  const selected = recipe({ size: '600', variant: 'secondary', intent: 'negative' });
  expect(selected.root).toContain('button__root--size_600');
  expect(selected.root).toContain('button__root--variant_secondary');
  expect(selected.root).not.toContain('button__root--compound_0');
  expect(selected.root).toContain('button__root--compound_');
  expect(recipe.variantKeys).toEqual(['size', 'variant', 'intent']);
  expect(recipe.css).toBe(buttonCss);
});

it('uses compact slot metadata without keeping duplicated CSS templates', () => {
  const compact = createStaticRecipe(
    {
      className: 'button',
      defaults: { size: '400', variant: 'primary' },
      staticSlots: ['root', 'label', 'icon'],
      base: {},
      variants: {},
      compounds: [
        { when: { variant: 'primary' }, css: {}, slots: ['root', 'label'] },
        { when: { variant: 'secondary' }, css: {}, slots: ['root'] },
      ],
    },
    ['size', 'variant'],
    { size: ['400', '600'], variant: ['primary', 'secondary'] },
  );

  expect(compact().root).toBe(
    'button__root button__root--size_400 button__root--variant_primary button__root--compound_0',
  );
  expect(compact().label).toContain('button__label--compound_0');
  expect(compact().icon).not.toContain('--compound_');
  expect(compact({ size: '600', variant: 'secondary' }).root).toContain('button__root--compound_1');
  expect(compact({ size: '600', variant: 'secondary' }).label).not.toContain('--compound_');
});
