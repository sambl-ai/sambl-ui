import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';
import { resolveUiRecipes } from '../internal/resolve-recipes';
import { createUiUsageCollector } from '../internal/scan-usage';

describe('runtime recipe selection', () => {
  const compiled = compileUiConfig(createDefaultTokenContract(), {
    components: { 'custom-banner': {}, 'shared-custom-content': {}, customAccent: {} },
  });
  const config = createUiRuntimeConfig(compiled);

  it('keeps loading indicators without pulling unrelated components or shared bases', () => {
    expect(resolveUiRecipes(config, ['Button'], compiled.metadata)).toEqual(['button', 'loader']);
    expect(resolveUiRecipes(config, ['button', 'FlexButton', 'Input', 'Button'])).toEqual([
      'button',
      'flex-button',
      'input',
      'loader',
    ]);
  });

  it('distinguishes public owners from recipes shared by other components', () => {
    expect(resolveUiRecipes(config, ['Field', 'Cell', 'List'])).toEqual([
      'list-item',
      'shared-cell',
      'shared-cell-addon',
      'shared-field-shell',
      'shared-list',
    ]);
    expect(resolveUiRecipes(config, ['Select'])).toEqual([
      'dropdown',
      'select-custom-item',
      'select-item',
    ]);
    expect(resolveUiRecipes(config, ['Dropdown'])).toEqual([
      'dropdown',
      'select-item',
      'separator',
    ]);
  });

  it('accepts style primitives and helpers without requiring recipes', () => {
    expect(
      resolveUiRecipes(config, [
        'Box',
        'Flex',
        'HStack',
        'VStack',
        'Icon',
        'Typography',
        'SamblProvider',
        'createListCollection',
        'createToaster',
        'useSamblSystem',
        'createSamblElement',
        'createSamblSystem',
        'createStaticRecipe',
      ]),
    ).toEqual([]);
  });

  it('resolves exact custom recipe keys and follows only reachable layer compositions', () => {
    const metadata = {
      recipes: compiled.metadata.recipes.map((recipe) => {
        if (recipe.component === 'custom-banner')
          return { ...recipe, compositions: { body: 'shared-custom-content' } };
        if (recipe.component === 'custom-content')
          return { ...recipe, compositions: { accent: 'customAccent', parent: 'custom-banner' } };
        return recipe;
      }),
    };
    expect(resolveUiRecipes(config, ['custom-banner'], metadata)).toEqual([
      'custom-banner',
      'customAccent',
      'shared-custom-content',
    ]);
    expect(resolveUiRecipes(config, ['CustomAccent'])).toEqual(['customAccent']);
    expect(resolveUiRecipes(config, ['customAccent', 'shared-input', 'tab'])).toEqual([
      'customAccent',
      'shared-input',
      'tab',
    ]);
  });

  it('retains all project recipes for unknown namespace access mixed with explicit sites', () => {
    const collector = createUiUsageCollector(config);
    collector.update(
      '/action.tsx',
      "import * as UI from '@sambl/ui'; const a = <UI.Button.Root size='400' />;",
    );
    const selected = createUiRuntimeConfig(compiled, collector.usage());
    expect(Object.keys(selected.recipeDefinitions)).toEqual(['button', 'loader']);
    expect(selected.css).not.toContain('.button__root--size_700');

    collector.update(
      '/catalog.ts',
      "import * as UI from '@sambl/ui'; export const get = (name: string) => UI[name];",
    );
    const full = createUiRuntimeConfig(compiled, collector.usage());
    expect(full.recipeDefinitions).toEqual(config.recipeDefinitions);
    expect(createUiRuntimeConfig(compiled, { components: ['*'] }).recipeDefinitions).toEqual(
      config.recipeDefinitions,
    );
    collector.update('/catalog.ts', undefined);
    expect(createUiRuntimeConfig(compiled, collector.usage())).toEqual(selected);
  });

  it('fails explicitly on unknown roots and missing child recipes', () => {
    for (const name of ['UnknownThing', 'constructor', '__proto__'])
      expect(() => resolveUiRecipes(config, [name])).toThrow(name);
    const { loader: _loader, ...recipeDefinitions } = config.recipeDefinitions;
    expect(() => resolveUiRecipes({ ...config, recipeDefinitions }, ['button'])).toThrow('loader');
  });
});
