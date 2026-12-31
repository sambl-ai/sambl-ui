import { describe, expect, it } from 'vitest';
import {
  getTokenAtPath,
  migrateTokenContractComponentSizes,
  type TokenContractV1,
  validateTokenContract,
} from '..';

const legacyContract = (): TokenContractV1 => ({
  schemaVersion: 1,
  modeCollections: {},
  core: { palette: {}, space: { '100': { type: 'number', value: 4 } } },
  semantic: {},
  components: {
    shared: {
      'semantic-text': {
        layers: { root: {} },
        size: {},
        dimensionOrder: ['style'],
        dimensions: { style: ['custom'] },
        theme: {
          default: {
            base: {},
            variants: {
              'style=custom': { root: { padding: { type: 'number', value: '{core.space.100}' } } },
            },
          },
        },
      },
      'base-component': {
        layers: { label: {} },
        size: { base: { label: { style: { type: 'string', value: 'compact' } } } },
      },
    },
    items: {
      'semantic-text': {
        layers: { root: {} },
        size: {},
        dimensionOrder: ['style'],
        dimensions: { style: ['custom'] },
        theme: {
          default: {
            base: {},
            variants: {
              'style=custom': {
                root: {
                  padding: {
                    type: 'number',
                    value:
                      '{components.shared.semantic-text.theme.default.variants.style=custom.root.padding}',
                  },
                },
              },
            },
          },
        },
      },
    },
  },
});

describe('legacy Semantic Text variant axis', () => {
  it('preserves custom values and references while migrating the known axis', () => {
    const source = legacyContract();
    const result = migrateTokenContractComponentSizes(source);
    expect(validateTokenContract(result.contract).issues).toEqual([]);
    expect(result.contract.components.items['semantic-text']?.dimensions).toEqual({
      variant: ['custom'],
    });
    expect(
      getTokenAtPath(
        result.contract,
        'components.items.semantic-text.theme.default.variants.variant=custom.root.padding',
      ),
    ).toEqual({
      type: 'number',
      value: '{components.shared.semantic-text.theme.default.variants.variant=custom.root.padding}',
    });
    expect(source.components.items['semantic-text']?.dimensions).toEqual({ style: ['custom'] });
    expect(
      getTokenAtPath(result.contract, 'components.shared.base-component.size.base.label.style'),
    ).toEqual({ type: 'string', value: 'compact' });
    expect(migrateTokenContractComponentSizes(result.contract)).toEqual({
      contract: result.contract,
      pathMap: {},
    });
  });

  it('reports an ambiguous custom contract instead of discarding either dimension', () => {
    const source = legacyContract();
    const component = source.components.items['semantic-text'];
    if (!component?.dimensions) throw new Error('Missing fixture dimension');
    component.dimensions.variant = ['separate-custom-axis'];
    expect(() => migrateTokenContractComponentSizes(source)).toThrow(
      'Semantic Text variant migration collision',
    );
    expect(component.dimensions).toEqual({
      style: ['custom'],
      variant: ['separate-custom-axis'],
    });
  });
});
