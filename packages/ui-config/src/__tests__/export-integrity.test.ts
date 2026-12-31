import { createDefaultTokenContract } from '@sambl/token-contract';
import { expect, it } from 'vitest';
import { compileUiConfig, compileUiConfigPlatforms } from '..';
import { stable } from '../internal/json';

it('compiles shared type and grid references for each platform in stable order', () => {
  const source = createDefaultTokenContract();
  const results = compileUiConfigPlatforms(source);
  const sorted = compileUiConfigPlatforms(stable(source) as typeof source);
  for (const [platform, compiled] of Object.entries(results)) {
    expect(compiled.diagnostics).toEqual([]);
    if (!compiled.runtimeConfig) throw new Error(platform);
    const { css, recipeDefinitions } = compiled.runtimeConfig;
    expect(css).toMatch(/root-col-number:\d+;/);
    expect(css).toContain('root-ignore-margin-horizontal:-');
    expect(JSON.stringify(recipeDefinitions['shared-base-component'])).toContain(
      'typography-compact-350-default',
    );
    expect(JSON.stringify(recipeDefinitions['shared-main-layout'])).toContain('--sambl-grid-bleed');
    expect(compiled.files).toEqual(sorted[platform].files);
  }
});
it('retains diagnostics for unknown typography and layout helpers', () => {
  const source = createDefaultTokenContract();
  const base = source.components.shared?.['base-component'];
  const layout = source.components.shared?.['main-layout'];
  if (!base || !layout) throw new Error('Missing shared recipes');
  const label = base.size['700'];
  const grid = layout.size.base;
  if (!('label' in label) || !('root' in grid) || !label.label || !grid.root)
    throw new Error('Missing layers');
  Object.assign(label.label, { style: { type: 'string', value: 'missing' } });
  Object.assign(grid.root, { 'unknown-helper': { type: 'number', value: 2 } });
  const { diagnostics } = compileUiConfig(source);
  expect(diagnostics.some((i) => i.path.includes('missing') && i.severity === 'error')).toBe(true);
  expect(diagnostics.some((i) => i.path.endsWith('unknown-helper'))).toBe(true);
});

it('preserves theme and media changes in shared label presets and reports invalid branches', () => {
  const source = createDefaultTokenContract();
  const row = source.components.shared?.['base-component']?.size['700'];
  if (!row || !('label' in row) || !row.label) throw new Error('Missing row');
  const style = {
    type: 'modes',
    value: { collection: 'theme', valueType: 'string', values: { light: 'compact', dark: 'text' } },
  };
  const size = {
    type: 'modes',
    value: {
      collection: 'size-class',
      valueType: 'string',
      values: { sm: '250', md: '300', lg: '350', xl: '400' },
    },
  };
  Object.assign(row.label, { style, size });
  const web = compileUiConfigPlatforms(source).web;
  expect(web.diagnostics).toEqual([]);
  expect(web.runtimeConfig?.css).toContain(
    '--sambl-label-components-shared-base-component-size-700-label-font-size:var(--font-sizes-semantic-typography-text-400-default-font-size)',
  );
  expect(web.runtimeConfig?.css).toContain(
    '--sambl-label-components-shared-base-component-size-700-label-font-size:var(--font-sizes-semantic-typography-compact-250-default-font-size)',
  );
  style.value.values.dark = 'missing';
  expect(
    compileUiConfig(source).diagnostics.some(
      (issue) => issue.path.includes('missing.400') && issue.severity === 'error',
    ),
  ).toBe(true);
});
