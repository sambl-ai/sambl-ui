import {
  createDefaultTokenContract,
  createTokenValueResolver,
  type TokenContractV1,
} from '@sambl/token-contract';
import { describe, expect, it } from 'vitest';
import { mediaTokenTransitions } from '../internal/media-token-transitions';
import { modeConfiguration } from '../internal/mode-configuration';
import { compilePandaTokens } from '../internal/tokens';

const modes = ['small', 'medium', 'large', 'wide'];
const widths = [0, 600, 900, 1200];
const variable = '--colors-semantic-transition-probe';

const createContract = (): TokenContractV1 => {
  const contract = createDefaultTokenContract();
  contract.core.palette.transition = {
    black: { type: 'color', value: '#111111' },
    white: { type: 'color', value: '#FFFFFF' },
  };
  delete contract.modeCollections['size-class'].role;
  contract.modeCollections.viewport = {
    role: 'media',
    modes,
    media: {
      breakpoints: Object.fromEntries(
        modes.map((mode, index) => [mode, { minWidth: widths[index] }]),
      ),
    },
  };
  contract.semantic['transition-probe'] = {
    type: 'modes',
    value: {
      collection: 'viewport',
      valueType: 'color',
      values: { small: '#111111', medium: '#111111', large: '#222222', wide: '#111111' },
    },
  };
  return contract;
};

const ruleAt = (css: Record<string, unknown>, query: string, selector = ':where(:root, :host)') =>
  (css[query] as Record<string, Record<string, unknown>> | undefined)?.[selector];

const entries = (values: string[], theme = 'light') =>
  modes.map((mode, index) => ({
    context: { viewport: mode, theme },
    value: values[index],
  }));

const compile = (contract: TokenContractV1) => {
  const { selectors } = modeConfiguration(contract, {});
  return compilePandaTokens(contract, createTokenValueResolver(contract), selectors);
};

describe('media token transitions', () => {
  it('omits a repeated breakpoint while retaining the initial value, changes, and switch back', () => {
    const result = compile(createContract());
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.globalCss[':where(:root, :host)']).toMatchObject({ [variable]: '#111111' });
    expect(ruleAt(result.globalCss, '@media (min-width: 0px)')).toMatchObject({
      [variable]: '#111111',
    });
    expect(ruleAt(result.globalCss, '@media (min-width: 600px)')?.[variable]).toBeUndefined();
    expect(ruleAt(result.globalCss, '@media (min-width: 900px)')).toMatchObject({
      [variable]: '#222222',
    });
    expect(ruleAt(result.globalCss, '@media (min-width: 1200px)')).toMatchObject({
      [variable]: '#111111',
    });
  });

  it('retains aliases at non-media boundaries and scope resets when another context changes', () => {
    const contract = createContract();
    contract.semantic['transition-probe'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'modes',
        values: {
          light: {
            collection: 'viewport',
            valueType: 'color',
            values: {
              small: '{core.palette.transition.black}',
              medium: '{core.palette.transition.black}',
              large: '{core.palette.transition.white}',
              wide: '{core.palette.transition.white}',
            },
          },
          dark: {
            collection: 'viewport',
            valueType: 'color',
            values: {
              small: '{core.palette.transition.white}',
              medium: '{core.palette.transition.black}',
              large: '{core.palette.transition.black}',
              wide: '{core.palette.transition.white}',
            },
          },
        },
      },
    };
    const result = compile(contract);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const light = ':where([data-theme="light"])';
    const dark = ':where([data-theme="dark"])';
    const black = 'var(--colors-core-palette-transition-black)';
    const white = 'var(--colors-core-palette-transition-white)';
    expect(result.globalCss[light]).toMatchObject({ [variable]: black });
    expect(result.globalCss[dark]).toMatchObject({ [variable]: white });
    expect(ruleAt(result.globalCss, '@media (min-width: 0px)', light)?.[variable]).toBe(black);
    expect(ruleAt(result.globalCss, '@media (min-width: 0px)', dark)?.[variable]).toBe(white);
    expect(ruleAt(result.globalCss, '@media (min-width: 600px)', light)?.[variable]).toBe(black);
    expect(ruleAt(result.globalCss, '@media (min-width: 600px)', dark)?.[variable]).toBe(black);
    expect(ruleAt(result.globalCss, '@media (min-width: 900px)', light)?.[variable]).toBe(white);
    expect(ruleAt(result.globalCss, '@media (min-width: 900px)', dark)?.[variable]).toBe(black);
    expect(ruleAt(result.globalCss, '@media (min-width: 1200px)', dark)?.[variable]).toBe(white);
  });

  it('removes a breakpoint only when every non-media context retains its previous value', () => {
    const contract = createContract();
    const { selectors } = modeConfiguration(contract, {});
    const resolved = [
      ...entries(['black', 'black', 'white', 'white']),
      ...entries(['white', 'white', 'black', 'black'], 'dark'),
    ];
    const result = mediaTokenTransitions(contract, ['viewport', 'theme'], selectors, resolved);
    expect(result.map(({ context }) => context)).toEqual([
      { viewport: 'small', theme: 'light' },
      { viewport: 'large', theme: 'light' },
      { viewport: 'small', theme: 'dark' },
      { viewport: 'large', theme: 'dark' },
    ]);
  });

  it.each([
    [
      'max-width',
      ['(max-width: 1200px)', '(max-width: 900px)', '(max-width: 600px)', '(max-width: 0px)'],
    ],
    [
      'mixed units',
      ['(min-width: 0px)', '(min-width: 40em)', '(min-width: 60em)', '(min-width: 80em)'],
    ],
    [
      'non-monotonic widths',
      ['(min-width: 0px)', '(min-width: 900px)', '(min-width: 600px)', '(min-width: 1200px)'],
    ],
    [
      'compound media queries',
      [
        '(min-width: 0px)',
        '(min-width: 600px) and (orientation: landscape)',
        '(min-width: 900px)',
        '(min-width: 1200px)',
      ],
    ],
  ])('leaves %s unchanged', (_label, queries) => {
    const contract = createContract();
    const resolved = entries(['same', 'same', 'changed', 'same']);
    const selectors = {
      viewport: Object.fromEntries(modes.map((mode, index) => [mode, `@media ${queries[index]}`])),
      theme: { light: ':where([data-theme="light"]) &' },
    };
    expect(mediaTokenTransitions(contract, ['viewport', 'theme'], selectors, resolved)).toBe(
      resolved,
    );
  });

  it('leaves interacting media collections unchanged', () => {
    const contract = createContract();
    const { selectors } = modeConfiguration(contract, {
      modeSelectors: {
        theme: { light: '@media (min-width: 0px)', dark: '@media (min-width: 500px)' },
      },
    });
    const resolved = entries(['same', 'same', 'changed', 'same']);
    expect(mediaTokenTransitions(contract, ['viewport', 'theme'], selectors, resolved)).toBe(
      resolved,
    );
  });
});
