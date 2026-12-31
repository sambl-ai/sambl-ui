import { createDefaultTokenContract, type TokenContractV1 } from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { compileUiConfig, modeAttributeName } from '..';
import { modeScope } from '../internal/mode-attributes';
import {
  modeConfiguration,
  responsiveConditions,
  scopePlatformCss,
} from '../internal/mode-configuration';

const withCollections = (modeCollections: TokenContractV1['modeCollections']) => ({
  ...createDefaultTokenContract(),
  modeCollections,
});
describe('custom collection and mode selectors', () => {
  it('retains standard attributes without aliasing case-sensitive names or the escape namespace', () => {
    expect(modeAttributeName('size-class')).toEqual('data-size-class');
    const keys = [
      'theme',
      'Theme',
      'Paper Stock',
      'Тема вечера',
      'sambl-key-5468656d65',
      'theme/other',
      '1',
      'a:b',
    ];
    const attributes = keys.map(modeAttributeName);
    expect(new Set(attributes.map((key) => key.toLowerCase())).size).toBe(keys.length);
    for (const name of attributes) expect(name).toMatch(/^data-[a-z0-9_-]+$/u);
  });
  it('escapes CSS strings while preserving the original selector keys and overrides', () => {
    const mode = 'Ink & "П",x';
    const contract = withCollections({ 'Paper Stock': { modes: ['Linen', mode] } });
    const selector = modeConfiguration(contract, {}).selectors['Paper Stock']?.[mode];
    expect(selector).toBe(
      String.raw`:where([data-sambl-key-50617065722053746f636b="Ink\000020\000026\000020\000022\00041f\000022\00002cx"]) &`,
    );
    expect(
      modeConfiguration(contract, { modeSelectors: { 'Paper Stock': { [mode]: '.custom &' } } })
        .selectors['Paper Stock']?.[mode],
    ).toBe('.custom &');
  });
  it('compiles a punctuation-rich mode into a CSS rule rather than a raw condition key', () => {
    const contract = createDefaultTokenContract();
    const collection = 'Paper Stock';
    const mode = 'Ink & "П",x';
    contract.modeCollections[collection] = { modes: ['Linen', mode] };
    contract.semantic['paper-probe'] = {
      type: 'modes',
      value: { collection, valueType: 'color', values: { Linen: '#111111', [mode]: '#222222' } },
    };
    const result = compileUiConfig(contract);
    expect(result.diagnostics.filter((issue) => issue.severity === 'error')).toEqual([]);
    const css = result.runtimeConfig?.css;
    expect(css).toContain(`${modeScope(collection, mode)}{--colors-semantic-paper-probe:#222222`);
    expect(css).not.toContain('_modePaper');
  });
  it('does not add selectors for absent platform and media roles', () => {
    expect(modeConfiguration(withCollections({}), {}).selectors).toEqual({});
    const view = {
      role: 'media' as const,
      modes: ['sm', 'lg'],
      media: { breakpoints: { sm: { maxWidth: 600 }, lg: { minWidth: 601 } } },
    };
    const noDevice = withCollections({ viewport: view });
    expect(responsiveConditions(noDevice).lg).toEqual([{ query: '@media (min-width: 601px)' }]);
    const device = 'Office & kiosk';
    const devices = withCollections({
      viewport: view,
      'Target device': { role: 'platform', modes: [device, 'Mobile', 'browser', 'tv'] },
    });
    const scope = modeScope('Target device', device);
    expect(responsiveConditions(devices).lg).toContainEqual({
      query: '@media (min-width: 601px)',
      selector: `${scope}&, ${scope} &`,
    });
    expect(
      scopePlatformCss({ ':where(:root, :host)': { '--size': 1 } }, device, 'Target device'),
    ).toEqual({ [scope]: { '--size': 1 } });
  });
  it('reports dormant-only bounds for an active breakpoint and keeps common bounds usable', () => {
    const contract = withCollections({
      view: {
        role: 'media',
        modes: ['base', 'wide'],
        media: { breakpoints: { wide: { platforms: { kiosk: { minWidth: 900 } } } } },
      },
    });
    expect(modeConfiguration(contract, {}).issues).toMatchObject([
      { severity: 'warning', path: 'modeCollections.view.media.breakpoints.wide' },
    ]);
    const common = withCollections({
      view: {
        role: 'media',
        modes: ['base', 'wide'],
        media: {
          breakpoints: { wide: { minWidth: 600, platforms: { kiosk: { minWidth: 900 } } } },
        },
      },
    });
    expect(modeConfiguration(common, {}).issues).toEqual([]);
    expect(modeConfiguration(common, {}).selectors.view?.wide).toBe('@media (min-width: 600px)');
  });
});
