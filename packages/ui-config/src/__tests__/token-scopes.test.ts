import {
  createDefaultTokenContract,
  createTokenValueResolver,
  type TokenLayerStyles,
} from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { splitSelectors } from '../internal/css-selectors';
import {
  appendPlatformTokens,
  modeConfiguration,
  scopePlatformCss,
} from '../internal/mode-configuration';
import { cssTokenValue } from '../internal/token-css';
import { compilePandaTokens } from '../internal/tokens';

describe('compact token scopes', () => {
  it('re-evaluates uniform aliases at every mode boundary without Cartesian selectors', () => {
    const contract = createDefaultTokenContract();
    contract.semantic['scope-source'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'modes',
        values: Object.fromEntries(
          ['light', 'dark'].map((theme, index) => [
            theme,
            {
              collection: 'platform',
              valueType: 'color',
              values: {
                web: index ? '#111111' : '#FFFFFF',
                apple: index ? '#222222' : '#EEEEEE',
                android: index ? '#333333' : '#DDDDDD',
              },
            },
          ]),
        ),
      },
    };
    contract.semantic['scope-alias'] = { type: 'color', value: '{semantic.scope-source}' };
    const { selectors } = modeConfiguration(contract, {});
    const result = compilePandaTokens(contract, createTokenValueResolver(contract), selectors);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const entries = Object.entries(result.globalCss).filter(
      ([, styles]) =>
        typeof styles === 'object' && styles !== null && '--colors-semantic-scope-alias' in styles,
    );
    expect(entries).toHaveLength(1);
    const selector = entries[0]?.[0] ?? '';
    expect(splitSelectors(selector)).toEqual([
      ':where(:root, :host)',
      ':where([data-theme="light"])',
      ':where([data-theme="dark"])',
      ':where([data-platform="apple"])',
      ':where([data-platform="android"])',
      ':where([data-platform="web"])',
    ]);
    expect(entries[0]?.[1]).toMatchObject({
      '--colors-semantic-scope-alias': 'var(--colors-semantic-scope-source)',
    });
  });

  it('scopes every branch of a compact selector list to its media platform', () => {
    const source = {
      '@media (min-width: 600px)': {
        ':where(:root, :host), :where([data-theme="light"]), :where([data-theme="dark"])': {
          '--probe': 'var(--source)',
        },
      },
    };
    const result = scopePlatformCss(source, 'apple');
    const media = result['@media (min-width: 600px)'] as Record<string, unknown>;
    const selectors = Object.keys(media).flatMap(splitSelectors);
    expect(selectors).toHaveLength(5);
    expect(
      selectors.every((selector) => selector.startsWith(':where([data-platform="apple"])')),
    ).toBe(true);
    expect(selectors).toContain(':where([data-platform="apple"])');
  });

  it('removes private component alias chains while retaining public token references', () => {
    const contract = createDefaultTokenContract();
    expect(
      cssTokenValue(contract, '{components.items.button.size.700.icon.size}', 'width', 'number'),
    ).toBe('var(--sizes-core-size-200)');
    expect(
      cssTokenValue(contract, '{semantic.colors.background.neutral-high}', 'color', 'color'),
    ).toBe('var(--colors-semantic-colors-background-neutral-high)');
  });

  it('keeps default media fallback out of explicit platforms and emits a web reset', () => {
    const contract = createDefaultTokenContract();
    const resolve = createTokenValueResolver(contract);
    const { selectors } = modeConfiguration(contract, {});
    const result = compilePandaTokens(contract, resolve, selectors);
    appendPlatformTokens(contract, resolve, {}, result.globalCss);
    const rules = result.globalCss['@media (min-width: 800px)'] as Record<string, unknown>;
    expect(rules).toBeDefined();
    const selectorsAtWidth = Object.keys(rules).flatMap(splitSelectors);
    expect(selectorsAtWidth).not.toContain(':where(:root, :host)');
    expect(selectorsAtWidth).toContain(
      ':where(:root, :host):where(:not([data-platform], [data-platform] *))',
    );
    expect(selectorsAtWidth).toContain(':where([data-platform="web"])');
  });

  it('keeps a theme-only component token active on explicit platforms when media queries coincide', () => {
    const contract = createDefaultTokenContract();
    const size = contract.components.items.button.size['400'];
    if (!size || 'type' in size) throw new Error('Missing starter button size');
    const root = size.root as TokenLayerStyles | undefined;
    if (!root) throw new Error('Missing starter button root');
    root['outline-color'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { light: '#111111', dark: '#FFFFFF' },
      },
    };
    const query = '@media (min-width: 800px)';
    const config = { modeSelectors: { theme: { dark: query } } };
    const resolve = createTokenValueResolver(contract);
    const { selectors } = modeConfiguration(contract, config);
    const result = compilePandaTokens(contract, resolve, selectors);
    appendPlatformTokens(contract, resolve, config, result.globalCss);

    const variable = '--colors-components-items-button-size-400-root-outline-color';
    const declarations = result.globalCss[query] as Record<string, Record<string, unknown>>;
    expect(declarations).toBeDefined();
    expect(
      Object.entries(declarations).some(
        ([selector, values]) =>
          !selector.includes('data-platform') && values[variable] === '#FFFFFF',
      ),
    ).toBe(true);
    expect(
      Object.entries(declarations).some(
        ([selector, values]) =>
          selector.includes('data-platform="web"') &&
          Object.keys(values).some((name) => name.startsWith('--')),
      ),
    ).toBe(true);
  });
});
