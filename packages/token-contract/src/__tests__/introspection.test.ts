import { describe, expect, it } from 'vitest';
import {
  getTokenAtPath,
  listTokenReferences,
  resolveTokenValuePreview,
  type TokenContractV1,
} from '..';

const createContract = (): TokenContractV1 => ({
  components: {
    items: {
      button: {
        layers: {
          label: {
            nodeType: 'TEXT',
          },
        },
        size: {
          md: {
            label: {
              'font-size': {
                type: 'number',
                value: '{core.typography.font-size.300}',
              },
            },
          },
        },
        theme: {
          light: {
            base: {
              label: {
                color: {
                  type: 'color',
                  value: '{semantic.colors.content.primary}',
                },
              },
            },
          },
        },
      },
    },
    shared: {
      control: {
        layers: {
          frame: {
            nodeType: 'FRAME',
          },
        },
        size: {
          md: {
            frame: {
              height: {
                type: 'number',
                value: 40,
              },
            },
          },
        },
      },
    },
    stateSchema: {
      groups: {},
    },
  },
  core: {
    typography: {
      'font-size': {
        '300': {
          type: 'number',
          value: 16,
        },
      },
    },
    palette: {
      brand: {
        '500': {
          type: 'modes',
          value: {
            collection: 'theme',
            valueType: 'color',
            values: {
              dark: '#66b7ff',
              light: '#0d99ff',
            },
          },
        },
      },
    },
    timing: {
      fast: {
        type: 'timing',
        value: 120,
      },
    },
  },
  modeCollections: {
    theme: {
      modes: ['light', 'dark'],
    },
  },
  schemaVersion: 1,
  semantic: {
    colors: {
      content: {
        primary: {
          type: 'color',
          value: '{core.palette.brand.500}',
        },
      },
    },
  },
});

describe('token contract introspection', () => {
  it('lists references from contract roots and supports type filtering', () => {
    const groups = listTokenReferences(createContract(), { type: 'color' });

    expect(groups.map((group) => group.group)).toEqual(['core', 'semantic', 'components.items']);
    expect(groups.flatMap((group) => group.refs.map((ref) => ref.path))).toEqual([
      'core.palette.brand.500',
      'semantic.colors.content.primary',
      'components.items.button.theme.light.base.label.color',
    ]);
  });

  it('restricts reference groups to the contract dependency direction', () => {
    const contract = createContract();

    expect(
      listTokenReferences(contract, {
        sourcePath: 'semantic.colors.content.primary',
        type: 'color',
      }).map((group) => group.group),
    ).toEqual(['core']);
    expect(
      listTokenReferences(contract, {
        sourcePath: 'components.shared.control.size.md.frame.height',
        type: 'number',
      }).map((group) => group.group),
    ).toEqual(['core']);
  });

  it('does not offer a reference that would create a direct or transitive cycle', () => {
    const contract = createContract();
    const semantic = contract.semantic as Record<string, unknown>;
    const colors = semantic.colors as Record<string, unknown>;
    colors.shadow = {
      neutral: {
        '200': {
          type: 'color',
          value: '{semantic.colors.content.primary}',
        },
      },
    };

    const availablePaths = listTokenReferences(contract, {
      sourcePath: 'semantic.colors.content.primary',
      type: 'color',
    }).flatMap((group) => group.refs.map((ref) => ref.path));

    expect(availablePaths).not.toContain('semantic.colors.content.primary');
    expect(availablePaths).not.toContain('semantic.colors.shadow.neutral.200');
    expect(availablePaths).toContain('core.palette.brand.500');
  });

  it('reads tokens and resolves preview values with active mode context', () => {
    const contract = createContract();

    expect(getTokenAtPath(contract, 'core.typography.font-size.300')?.type).toBe('number');
    expect(resolveTokenValuePreview(contract, 'core.palette.brand.500', { theme: 'dark' })).toBe(
      '#66b7ff',
    );
    expect(resolveTokenValuePreview(contract, 'semantic.colors.content.primary')).toBe(
      '{core.palette.brand.500}',
    );
  });

  it('lists timing references for timing-only pickers', () => {
    const groups = listTokenReferences(createContract(), { type: 'timing' });

    expect(groups).toEqual([
      {
        group: 'core',
        label: 'Core',
        refs: [
          expect.objectContaining({
            path: 'core.timing.fast',
            ref: '{core.timing.fast}',
            type: 'timing',
            valuePreview: '120',
          }),
        ],
      },
    ]);
  });
});
