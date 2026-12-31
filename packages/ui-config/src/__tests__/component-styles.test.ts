import { createDefaultTokenContract } from '@sambl/token-contract';
import { expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';

it('exports registered spacing, string and outline properties into the runtime recipe', () => {
  const contract = createDefaultTokenContract();
  const root = contract.components.items.button.theme.default.base.root;
  root['margin-block'] = { type: 'number', value: 12 };
  root['outline-width'] = { type: 'number', value: 2 };
  root['font-style'] = {
    type: 'modes',
    value: {
      collection: 'theme',
      valueType: 'string',
      values: { light: 'italic', dark: 'normal' },
    },
  };
  const result = compileUiConfig(contract);
  expect(
    result.diagnostics.filter(
      (issue) =>
        issue.severity === 'error' || /margin-block|font-style|outline-width/.test(issue.path),
    ),
  ).toEqual([]);
  const css = createUiRuntimeConfig(result).css;
  for (const prop of ['margin-block', 'outline-width', 'font-style'])
    expect(css).toContain(`${prop}:var(--`);
  expect(css).toContain('root-margin-block:12px');
  expect(css).toContain('root-font-style:italic');
  expect(css).toContain('root-font-style:normal');
});

it('keeps CSS lengths, expressions and unitless scalars intact', () => {
  const contract = createDefaultTokenContract();
  const root = contract.components.items.button.theme.default.base.root;
  root.width = { type: 'string', value: 'calc(100% - 2rem)' };
  root.height = {
    type: 'modes',
    value: { collection: 'theme', valueType: 'string', values: { light: 'auto', dark: '80%' } },
  };
  root['min-width'] = { type: 'number', value: 72 };
  root.opacity = { type: 'number', value: 0.5 };
  const result = compileUiConfig(contract);
  expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  const css = createUiRuntimeConfig(result).css;
  for (const text of [
    'root-width:calc(100% - 2rem)',
    'root-height:auto',
    'root-height:80%',
    'root-min-width:72px',
    'root-opacity:0.5;',
  ])
    expect(css).toContain(text);
});

it('ellipsizes only the Button label without shrinking icons or replacing size tokens', () => {
  const { recipeDefinitions } = createUiRuntimeConfig(
    compileUiConfig(createDefaultTokenContract()),
  );
  const { base, variants } = recipeDefinitions.button.css;
  expect(base.content).toContain('min-width:0');
  expect(base.content).not.toContain('overflow:hidden');
  for (const style of [
    'display:block',
    'min-width:0',
    'white-space:nowrap',
    'overflow:hidden',
    'text-overflow:ellipsis',
  ])
    expect(base.label).toContain(style);
  for (const slot of [base.icon, base.compensation]) expect(slot).toContain('flex-shrink:0');
  for (const slot of [base.label, base.content]) expect(slot).not.toMatch(/[{;]width:|flex-grow:/);
  for (const { label } of Object.values(variants.size)) {
    expect(label).toContain('line-height:var(--line-heights-');
    expect(label).toContain('padding-block-end:var(--spacing-');
  }
  expect(recipeDefinitions.chip.css.base.content).toContain('overflow:hidden');
  expect(recipeDefinitions['flex-button'].css.base.content).not.toContain('text-overflow:ellipsis');
});

it('leaves the size of an embedded Toast.Icon to the supplied graphic', () => {
  const compiled = compileUiConfig(createDefaultTokenContract());
  const { recipeDefinitions } = createUiRuntimeConfig(compiled);
  const css = recipeDefinitions.toast.css.base.icon;
  expect(css).toContain('flex-shrink:0');
  expect(css).not.toMatch(/(?:width|height|font-size):/);
});

it('applies square dimensions directly to contract icon layers without changing the font size', () => {
  const compiled = compileUiConfig(createDefaultTokenContract());
  const { recipeDefinitions } = createUiRuntimeConfig(compiled);
  // Toast.Icon hosts a complete, independently sized RichIcon (covered above).
  const owners = compiled.metadata.recipes.filter(
    (recipe) =>
      recipe.section === 'items' && recipe.slots.includes('icon') && recipe.component !== 'toast',
  );
  expect(owners.map(({ component }) => component)).toContain('button');
  for (const { component } of owners) {
    const recipe = recipeDefinitions[component].css;
    const css = recipe.base.icon;
    expect(css, component).toContain('display:inline-flex');
    expect(css, component).toContain('align-items:center');
    expect(css, component).toContain('justify-content:center');
    const sizes = [recipe.base, ...Object.values(recipe.variants.size ?? {})]
      .map((slots) => slots.icon)
      .filter((icon) => icon?.includes('width:var('));
    expect(sizes.length, component).toBeGreaterThan(0);
    for (const style of sizes) {
      const width = /width:(var\([^)]+\))/.exec(style)?.[1];
      expect(style, component).toContain(`height:${width};`);
      expect(style, component).not.toContain('font-size:');
    }
  }
});

it('respects explicit icon typography without changing the parent font', () => {
  const contract = createDefaultTokenContract();
  const size = contract.components.items.button.size['700'];
  if (!size || 'type' in size) throw new Error('Missing button size 700');
  size.icon = {
    size: { type: 'number', value: 24 },
    'font-size': { type: 'number', value: 13 },
  };
  const { recipeDefinitions } = createUiRuntimeConfig(compileUiConfig(contract));
  const button = recipeDefinitions.button.css.variants.size['700'];
  expect(button.icon).toContain(
    'font-size:var(--font-sizes-components-items-button-size-700-icon-font-size)',
  );
  expect(button.root).not.toContain('font-size:');
});
