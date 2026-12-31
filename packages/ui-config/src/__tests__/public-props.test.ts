import { createDefaultTokenContract } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig } from '..';

describe('intentional component API', () => {
  it('derives component axes from the contract and keeps Figma interaction axes private', () => {
    const compiled = compileUiConfig(createDefaultTokenContract());
    expect(compiled.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const axes = (name: string) =>
      compiled.metadata.recipes.find((recipe) => recipe.component === name)?.variants;
    expect(axes('semantic-text')).toHaveProperty('variant');
    expect(axes('semantic-text')).not.toHaveProperty('style');
    expect(axes('semantic-text')).not.toHaveProperty('size');
    expect(axes('cell')).toEqual({ size: ['lg', 'md'] });
    expect(axes('cell-addon')).toEqual({});
    for (const name of [
      'input',
      'inline-input',
      'textarea',
      'field-shell',
      'character-count',
      'segment',
      'segmented-control',
    ]) {
      for (const axis of ['state', 'semanticState', 'isFilled', 'segments', 'position'])
        expect(axes(name)).not.toHaveProperty(axis);
    }
    expect(
      compiled.metadata.recipes.find((recipe) => recipe.component === 'cell')?.compositions,
    ).toEqual({ addon: 'shared-cell-addon' });
  });
});
