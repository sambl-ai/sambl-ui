import { describe, expect, it } from 'vitest';
import {
  commitTokenFigmaBindingManifest,
  compileTokenContractPreview,
  createAgentPreviewPayload,
  createDefaultTokenContract,
  getTokenAtPath,
  selectCompileOperations,
  type TokenContractV1,
  type TokenFigmaBindingManifest,
  toFigmaApplyPlan,
} from '..';
import { resolveFigmaVariableScopes } from '../compile/variables-scopes';

const createContract = (): TokenContractV1 => {
  return {
    components: {
      items: {},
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
        groups: {
          interaction: {
            priority: 10,
            values: {
              hover: 100,
            },
          },
        },
      },
    },
    core: {
      opacity: {
        '100': {
          type: 'number',
          value: 1,
        },
      },
      palette: {
        neutral: {
          '100': {
            type: 'color',
            value: '#ffffff',
          },
          '900': {
            type: 'color',
            value: '#111111',
          },
        },
      },
      space: {
        '100': {
          type: 'number',
          value: 4,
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
        surface: {
          type: 'color',
          value: '{core.palette.neutral.100}',
        },
        text: {
          type: 'color',
          value: '{core.palette.neutral.900}',
        },
      },
    },
  };
};

const createAppliedVariableManifest = (
  preview: ReturnType<typeof compileTokenContractPreview>,
): TokenFigmaBindingManifest => {
  const collectionsPlan = preview.plan.collectionsPlan ?? [];
  const variablesPlan = preview.plan.variablesPlan ?? [];
  const collectionIds = new Map(
    collectionsPlan.map((plan, index) => [plan.collectionKey, `VariableCollectionId:${index}`]),
  );
  return commitTokenFigmaBindingManifest({
    currentRevisionId: 'revision-a',
    payload: {
      collectionsPlan,
      compilePlanId: preview.plan.compilePlanId ?? 'compile-plan',
      contractRevisionId: 'revision-a',
      fileKey: 'file-a',
      operationResults: [
        ...collectionsPlan.map((plan) => ({
          collectionId: collectionIds.get(plan.collectionKey) ?? '',
          modeIdsByName: Object.fromEntries(
            plan.modes.map((mode, index) => [mode, `ModeId:${plan.collectionKey}:${index}`]),
          ),
          operationId: plan.operationId,
          status: 'updated' as const,
        })),
        ...variablesPlan.map((plan, index) => ({
          collectionId: collectionIds.get(plan.collectionKey) ?? '',
          operationId: plan.operationId,
          status: 'updated' as const,
          variableId: `VariableID:${index}`,
        })),
      ],
      variablesPlan,
    },
    projectId: 'project-a',
  }).manifest;
};

const createContractWithLayoutGrid = (): TokenContractV1 => {
  const contract = createContract();
  contract.semantic.styles = {
    'layout-grid': {
      content: {
        layoutGrids: [
          {
            alignment: 'STRETCH',
            count: 12,
            gutter: '{core.space.100}',
            offset: 0,
            pattern: 'COLUMNS',
          },
        ],
      },
    },
  };
  contract.components.items['main-layout'] = {
    layers: { root: { nodeType: 'FRAME' } },
    size: {},
    theme: {
      default: {
        base: {
          root: {
            'layout-grid-style': {
              type: 'string',
              value: '{semantic.styles.layout-grid.content}',
            },
          },
        },
      },
    },
  };
  return contract;
};

const createContractWithPaintStyles = (): TokenContractV1 => {
  const contract = createContract();
  contract.semantic.styles = {
    paint: {
      surface: {
        paints: [
          {
            color: '{core.palette.neutral.100}',
            type: 'SOLID',
          },
        ],
      },
      text: {
        paints: [
          {
            color: '{core.palette.neutral.900}',
            type: 'SOLID',
          },
        ],
      },
    },
  };
  contract.components.items.button = {
    layers: { root: { nodeType: 'FRAME' } },
    size: {},
    theme: {
      default: {
        base: {
          root: {
            'color-style': {
              type: 'string',
              value: '{semantic.styles.paint.surface}',
            },
          },
          text: {
            'color-style': {
              type: 'string',
              value: '{semantic.styles.paint.text}',
            },
          },
        },
      },
    },
  };
  return contract;
};

describe('compileTokenContractPreview', () => {
  it('requires Figma modes only for exported collections with multiple modes', () => {
    const contract = createContract();
    const modeCollectionCases: TokenContractV1['modeCollections'][] = [
      {},
      { appearance: { modes: ['day'] } },
      { appearance: { modes: ['day', 'night'] } },
    ];
    for (const modeCollections of modeCollectionCases) {
      contract.modeCollections = modeCollections;
      const preview = compileTokenContractPreview({ contract });
      expect(preview.plan.modeSupportRequired).toBe(false);
      expect(preview.warnings).not.toContainEqual(
        expect.objectContaining({ code: 'MODE_SUPPORT_REQUIRED' }),
      );
    }

    contract.semantic.colors = {
      surface: {
        type: 'modes',
        value: {
          collection: 'appearance',
          valueType: 'color',
          values: { day: '#ffffff', night: '#111111' },
        },
      },
      text: { type: 'color', value: '{core.palette.neutral.900}' },
    };
    const preview = compileTokenContractPreview({ contract });
    expect(preview.plan.modeSupportRequired).toBe(true);
    expect(preview.warnings).toContainEqual(
      expect.objectContaining({ code: 'MODE_SUPPORT_REQUIRED' }),
    );
  });

  it('plans literal-to-modes migration by persisted collection ID and keeps compatibility IDs', () => {
    const contract = createContract();
    contract.semantic.colors = {
      ...contract.semantic.colors,
      text: { type: 'color', value: '#111111' },
    };
    const initialPreview = compileTokenContractPreview({ contract });
    const manifest = createAppliedVariableManifest(initialPreview);
    const binding = manifest.variables['semantic.colors.text'];
    if (!binding) throw new Error('Expected semantic colors text binding');
    binding.compatibilityBindings = [
      {
        figmaCollectionId: 'VariableCollectionId:legacy',
        figmaVariableId: 'VariableID:legacy',
      },
    ];
    contract.semantic.colors = {
      ...contract.semantic.colors,
      text: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: { dark: '#ffffff', light: '#111111' },
        },
      },
    };
    const preview = compileTokenContractPreview({ contract, existingManifest: manifest });
    const plan = preview.plan.variablesPlan?.find(
      (entry) => entry.tokenPath === 'semantic.colors.text',
    );
    expect(plan?.collectionMigration).toEqual({
      sourceCollectionId: binding.figmaCollectionId,
      sourceVariableId: binding.figmaVariableId,
    });
    expect(plan?.compatibilityBindings).toEqual(binding.compatibilityBindings);
    expect(preview.plan.applyOperations).toContainEqual(
      expect.objectContaining({ operationId: plan?.operationId }),
    );
  });

  it('emits only scopes supported by the resolved Figma variable type', () => {
    const contract = createContract();
    contract.metadata = {
      semanticColorScopes: {
        text: ['FONT_SIZE', 'TEXT_FILL'],
      },
    };

    expect(
      resolveFigmaVariableScopes(
        contract,
        'semantic.typography.body.default.font-size',
        { type: 'string', value: '16' },
        false,
      ),
    ).toEqual([]);
    expect(
      resolveFigmaVariableScopes(
        contract,
        'components.items.main-layout.device-name',
        { type: 'boolean', value: true },
        false,
      ),
    ).toEqual([]);
    expect(
      resolveFigmaVariableScopes(
        contract,
        'semantic.colors.text',
        { type: 'color', value: '#111111' },
        false,
      ),
    ).toEqual(['TEXT_FILL']);
  });

  it('keeps non-fill color scopes alongside the ALL_FILLS shorthand', () => {
    const contract = createContract();
    contract.metadata = {
      semanticColorScopes: {
        text: ['FRAME_FILL', 'ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR'],
      },
    };

    expect(
      resolveFigmaVariableScopes(
        contract,
        'semantic.colors.text',
        { type: 'color', value: '#111111' },
        false,
      ),
    ).toEqual(['ALL_FILLS', 'STROKE_COLOR', 'EFFECT_COLOR']);
  });

  it('compiles the complete starter inventory without collection or name collisions', () => {
    const contract = createDefaultTokenContract();
    const preview = compileTokenContractPreview({
      contract,
    });
    const variables = preview.plan.variablesPlan ?? [];
    const collectionCounts = variables.reduce<Record<string, number>>((counts, variable) => {
      counts[variable.collectionName] = (counts[variable.collectionName] ?? 0) + 1;
      return counts;
    }, {});
    const variableTypesByIdentity = new Map(
      variables.map((variable) => [
        `${variable.collectionName}:${variable.variableName}`,
        variable.resolvedType,
      ]),
    );
    const invalidAliasTargets = variables.flatMap((variable) =>
      Object.entries(variable.valuesByMode).flatMap(([mode, value]) => {
        if (typeof value !== 'object' || value.type !== 'alias') {
          return [];
        }
        const identity = `${value.collectionName ?? variable.collectionName}:${value.ref}`;
        const targetType = variableTypesByIdentity.get(identity);
        return targetType === variable.resolvedType
          ? []
          : [
              `${variable.tokenPath}:${mode}:${identity}:${targetType ?? 'missing'}->${variable.resolvedType}`,
            ];
      }),
    );
    const neutral100 = preview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'core.palette.neutral.100',
    );
    const brandExtraLow = preview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'semantic.colors.background.brand-extra-low',
    );

    expect(preview.diagnostics).toEqual([]);
    expect(variables.some((variable) => variable.tokenPath.startsWith('service.'))).toBe(false);
    expect(JSON.stringify(contract)).not.toContain('$value');
    expect(JSON.stringify(contract)).not.toContain('rgba(');
    expect(getTokenAtPath(contract, 'semantic.colors.overlay.brand')).toEqual({
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: {
          light: { alpha: 0.12, color: '{core.palette.brand.700}' },
          dark: { alpha: 0.2, color: '{core.palette.brand.700}' },
        },
      },
    });
    expect(contract.core.opacity).toBeUndefined();
    expect(variables).toHaveLength(2418);
    expect(variableTypesByIdentity.size).toBe(2418);
    expect(invalidAliasTargets).toEqual([]);
    expect(collectionCounts).toEqual({
      core: 1155,
      platform: 36,
      'size-class': 246,
      theme: 981,
    });
    expect(variables.filter((variable) => variable.figmaOnly)).toHaveLength(110);
    expect(
      variables.find((variable) => variable.variableName === 'palette/brand/700/12'),
    ).toMatchObject({
      collectionName: 'theme',
      figmaOnly: true,
      valuesByMode: {
        dark: expect.objectContaining({ a: 0.12, type: 'color' }),
        light: expect.objectContaining({ a: 0.12, type: 'color' }),
      },
    });
    expect(
      variables.find((variable) => variable.variableName === 'colors/overlay/brand'),
    ).toMatchObject({
      aliasPreserved: true,
      valuesByMode: {
        dark: { collectionName: 'theme', ref: 'palette/brand/700/20', type: 'alias' },
        light: {
          collectionName: 'theme',
          ref: 'palette/brand/700/12',
          type: 'alias',
        },
      },
    });
    expect(neutral100?.variableName).toBe('palette/neutral/100');
    expect(neutral100?.valuesByMode.light).toMatchObject({
      b: 243 / 255,
      g: 243 / 255,
      r: 242 / 255,
      type: 'color',
    });
    expect(neutral100?.valuesByMode.dark).toMatchObject({
      b: 32 / 255,
      g: 32 / 255,
      r: 32 / 255,
      type: 'color',
    });
    expect(brandExtraLow).toMatchObject({
      collectionName: 'theme',
      valuesByMode: {
        dark: {
          collectionName: 'theme',
          ref: 'palette/brand-extra/100',
          type: 'alias',
        },
        light: {
          collectionName: 'theme',
          ref: 'palette/brand-extra/100',
          type: 'alias',
        },
      },
    });
    expect(preview.plan.effectStylesPlan).toEqual([
      expect.objectContaining({
        effects: [
          {
            'blur-radius': '8px',
            color: '{semantic.effect.shadow.100}',
            'offset-x': '0px',
            'offset-y': '4px',
            'spread-radius': '0px',
            type: 'drop-shadow',
          },
        ],
        styleName: 'shadow/100',
        variableRefsByProperty: { '0.color': 'effect/shadow/100' },
      }),
      expect.objectContaining({ styleName: 'shadow/500' }),
      expect.objectContaining({ styleName: 'shadow/900' }),
    ]);
    expect(preview.plan.layoutGridStylesPlan).toEqual([
      expect.objectContaining({
        styleName: 'main-layout/grid',
        variableRefsByProperty: {
          '0.count': 'shared-components/main-layout/size/base/root/col-number',
          '0.gutterSize': 'shared-components/main-layout/size/base/root/gutter',
          '0.offset': 'shared-components/main-layout/size/base/root/margin-horizontal',
        },
      }),
    ]);
    expect(preview.plan.textStylesPlan).toHaveLength(74);
    expect(
      preview.plan.textStylesPlan?.reduce(
        (total, style) => total + Object.keys(style.variableRefsByProperty ?? {}).length,
        0,
      ),
    ).toBe(370);
    expect(
      preview.plan.textStylesPlan?.every((style) =>
        ['font-family', 'font-size', 'font-weight', 'letter-spacing', 'line-height'].every(
          (property) => property in (style.variableRefsByProperty ?? {}),
        ),
      ),
    ).toBe(true);
    expect(preview.plan.textStylesPlan).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          styleName: 'display/350/default',
          variableRefsByProperty: {
            'font-family': 'semantic-typography/display/350/default/font-family',
            'font-size': 'semantic-typography/display/350/default/font-size',
            'font-weight': 'semantic-typography/display/350/default/font-weight',
            'letter-spacing': 'semantic-typography/display/350/default/letter-spacing',
            'line-height': 'semantic-typography/display/350/default/line-height',
          },
        }),
        expect.objectContaining({
          styleName: 'semantic/header-xl/default',
          variableRefsByProperty: {
            'font-family': 'semantic-typography/semantic/header-xl/default/font-family',
            'font-size': 'semantic-typography/semantic/header-xl/default/font-size',
            'font-weight': 'semantic-typography/semantic/header-xl/default/font-weight',
            'letter-spacing': 'semantic-typography/semantic/header-xl/default/letter-spacing',
            'line-height': 'semantic-typography/semantic/header-xl/default/line-height',
          },
        }),
      ]),
    );
    expect(
      variables.find(
        (variable) =>
          variable.tokenPath === 'semantic.typography.semantic.header-xl.default.font-size',
      ),
    ).toMatchObject({
      collectionName: 'size-class',
      variableName: 'semantic-typography/semantic/header-xl/default/font-size',
    });
    expect(
      variables.find(
        (variable) => variable.tokenPath === 'semantic.typography.display.350.default.font-size',
      ),
    ).toMatchObject({
      collectionName: 'core',
      variableName: 'semantic-typography/display/350/default/font-size',
    });
  });

  it('uses the audited Figma collection and mode identities directly', () => {
    const contract = createDefaultTokenContract();
    const preview = compileTokenContractPreview({ contract });
    const platform = preview.plan.collectionsPlan?.find(
      (plan) => plan.collectionKey === 'platform',
    );

    expect(contract.modeCollections.platform).toEqual({
      modes: ['apple', 'android', 'web'],
      role: 'platform',
    });
    expect(contract.modeCollections['size-class']).toMatchObject({
      modes: ['sm', 'md', 'lg', 'xl'],
      media: {
        breakpoints: {
          lg: { platforms: { web: { minWidth: 800, maxWidth: 1199 } } },
        },
      },
    });
    expect(contract.modeCollections.brand).toBeUndefined();
    expect(contract.metadata).toBeUndefined();
    expect(preview.diagnostics).toEqual([]);
    expect(
      preview.plan.collectionsPlan?.map((collection) => collection.collectionName).sort(),
    ).toEqual(['core', 'platform', 'size-class', 'theme']);
    expect(platform).toMatchObject({
      collectionName: 'platform',
      defaultMode: 'apple',
      modes: ['apple', 'android', 'web'],
    });
  });

  it('keeps Text Style settings out of Figma Variables while preserving them in the style plan', () => {
    const contract = createDefaultTokenContract();
    const typography = contract.semantic.typography as Record<string, unknown>;
    const display = typography.display as Record<string, unknown>;
    const size = display['350'] as Record<string, unknown>;
    const preset = size.default as Record<string, unknown>;
    preset['text-decoration'] = 'underline';
    preset['text-decoration-style'] = 'dotted';
    preset['text-decoration-thickness'] = '5%';
    preset['text-transform'] = 'uppercase';

    const preview = compileTokenContractPreview({ contract });
    const style = (preview.plan.textStylesPlan ?? []).find(
      (plan) => plan.stylePath === 'semantic.typography.display.350.default',
    );

    expect(style).toMatchObject({
      properties: expect.objectContaining({
        'text-decoration': 'underline',
        'text-decoration-style': 'dotted',
        'text-decoration-thickness': '5%',
        'text-transform': 'uppercase',
      }),
      styleName: 'display/350/default',
    });
    expect(style?.variableRefsByProperty).not.toHaveProperty('text-decoration');
    expect(
      (preview.plan.variablesPlan ?? []).some((variable) =>
        variable.tokenPath.includes('text-decoration'),
      ),
    ).toBe(false);
  });

  it('normalizes RGB, HSL and alpha color literals for variables', () => {
    const contract = createContract();
    contract.core.palette.neutral['200'] = {
      type: 'color',
      value: 'rgb(122, 56, 56)',
    };
    contract.core.palette.neutral['300'] = {
      type: 'color',
      value: 'hsl(0deg 37.08% 34.9%)',
    };
    contract.core.palette.neutral['400'] = {
      type: 'color',
      value: { alpha: 0.5, color: '#ff0000' },
    };
    contract.core.opacity = {
      ...(contract.core.opacity ?? {}),
      '550': {
        type: 'number',
        value: 0.55,
      },
    };
    contract.core.palette.neutral['500'] = {
      type: 'color',
      value: { alpha: '{core.opacity.550}', color: '#ff0000' },
    };
    contract.core.palette.neutral['600'] = {
      type: 'color',
      value: { alpha: '{core.opacity.550}', color: '{core.palette.neutral.100}' },
    };
    const preview = compileTokenContractPreview({ contract });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));

    expect(byPath.get('core.palette.neutral.200')).toMatchObject({
      collectionKey: 'core',
    });
    expect(byPath.get('core.palette.neutral.200')?.valuesByMode.value).toMatchObject({
      b: 56 / 255,
      g: 56 / 255,
      r: 122 / 255,
      type: 'color',
    });
    expect(byPath.get('core.palette.neutral.300')?.valuesByMode.value).toMatchObject({
      b: expect.any(Number),
      g: expect.any(Number),
      r: expect.any(Number),
      type: 'color',
    });
    expect(byPath.get('core.palette.neutral.400')?.valuesByMode.value).toMatchObject({
      a: 0.5,
      b: 0,
      g: 0,
      r: 1,
      type: 'color',
    });
    expect(byPath.get('core.palette.neutral.500')?.valuesByMode.value).toMatchObject({
      a: 0.55,
      b: 0,
      g: 0,
      r: 1,
      type: 'color',
    });
    expect(byPath.get('core.palette.neutral.600')?.valuesByMode.value).toMatchObject({
      collectionName: 'core',
      ref: 'palette/neutral/100/55',
      type: 'alias',
    });
    expect(byPath.get('figma-only.palette-alpha.core.palette.neutral.100.55')).toMatchObject({
      figmaOnly: true,
      materialized: true,
      valuesByMode: { value: { a: 0.55, b: 1, g: 1, r: 1, type: 'color' } },
      variableName: 'palette/neutral/100/55',
    });
  });

  it('materializes a shared hidden proxy for a semantic ref alpha color', () => {
    const contract = createContract();
    contract.core.palette.goose = {
      '500': {
        type: 'color',
        value: '#C1C1C1',
      },
    };
    (contract.semantic.colors as Record<string, unknown>).something = {
      '200': {
        type: 'color',
        value: {
          alpha: 0.69,
          color: '{core.palette.goose.500}',
        },
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));

    expect(byPath.get('semantic.colors.something.200')).toMatchObject({
      aliasPreserved: false,
      collectionKey: 'core',
      valuesByMode: {
        value: {
          collectionName: 'core',
          ref: 'palette/goose/500/69',
          type: 'alias',
        },
      },
    });
    expect(byPath.get('figma-only.palette-alpha.core.palette.goose.500.69')).toMatchObject({
      figmaOnly: true,
      materialized: true,
      valuesByMode: { value: { a: 0.69, type: 'color' } },
      variableName: 'palette/goose/500/69',
    });

    const applyPlan = toFigmaApplyPlan(preview, {
      operationIds: [
        byPath.get('semantic.colors.something.200')?.operationId ?? '',
        byPath.get('figma-only.palette-alpha.core.palette.goose.500.69')?.operationId ?? '',
      ],
    });
    expect(
      applyPlan.variablesPlan?.some((plan) => plan.tokenPath === 'semantic.colors.something.200'),
    ).toBe(true);
    expect(
      applyPlan.variablesPlan?.some(
        (plan) => plan.tokenPath === 'figma-only.palette-alpha.core.palette.goose.500.69',
      ),
    ).toBe(true);
  });

  it('materializes deduplicated hidden proxies for ref alpha colors in modes', () => {
    const contract = createContract();
    contract.core.palette.goose = {
      '500': {
        type: 'color',
        value: '#C1C1C1',
      },
    };
    (contract.semantic.colors as Record<string, unknown>).something = {
      '100': {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: {
              alpha: 0.81,
              color: '{core.palette.goose.500}',
            },
            light: {
              alpha: 0.6,
              color: '{core.palette.goose.500}',
            },
          },
        },
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));

    expect(byPath.get('semantic.colors.something.100')).toMatchObject({
      aliasPreserved: true,
      collectionKey: 'theme',
      dependencyPaths: ['core.palette.goose.500'],
      valuesByMode: {
        dark: {
          collectionName: 'core',
          ref: 'palette/goose/500/81',
          type: 'alias',
        },
        light: {
          collectionName: 'core',
          ref: 'palette/goose/500/60',
          type: 'alias',
        },
      },
    });
    expect(
      [...byPath.keys()].filter(
        (path) => path === 'figma-only.palette-alpha.core.palette.goose.500.81',
      ),
    ).toHaveLength(1);
    expect(byPath.get('figma-only.palette-alpha.core.palette.goose.500.60')).toMatchObject({
      figmaOnly: true,
      materialized: true,
      valuesByMode: { value: { a: 0.6, type: 'color' } },
    });
  });

  it('keeps fully opaque composite colors as variable aliases', () => {
    const contract = createContract();
    contract.core.palette.neutral['200'] = {
      type: 'color',
      value: {
        alpha: 1,
        color: '{core.palette.neutral.100}',
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));

    expect(byPath.get('core.palette.neutral.200')).toMatchObject({
      valuesByMode: {
        value: {
          collectionName: 'core',
          ref: 'palette/neutral/100',
          type: 'alias',
        },
      },
    });
    expect(byPath.get('figma-only.palette-alpha.core.palette.neutral.100.100')).toBeUndefined();
  });

  it('materializes a zero-alpha proxy for a transparent color reference', () => {
    const contract = createContract();
    contract.core.palette.neutral['200'] = {
      type: 'color',
      value: {
        alpha: 0,
        color: '{core.palette.neutral.100}',
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const variable = preview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'core.palette.neutral.200',
    );

    expect(variable).toMatchObject({
      aliasPreserved: false,
      valuesByMode: {
        value: {
          collectionName: 'core',
          ref: 'palette/neutral/100/0',
          type: 'alias',
        },
      },
    });
    expect(
      preview.plan.variablesPlan?.find(
        (plan) => plan.tokenPath === 'figma-only.palette-alpha.core.palette.neutral.100.0',
      ),
    ).toMatchObject({
      figmaOnly: true,
      materialized: true,
      valuesByMode: { value: { a: 0, type: 'color' } },
    });
  });

  it('names semantic recursive color branches by inner mode without typography family suffix', () => {
    const contract = createContract();
    contract.modeCollections = {
      brand: {
        modes: ['cola', 'sprite'],
      },
      theme: {
        modes: ['light', 'dark'],
      },
    };
    (contract.semantic.colors as Record<string, unknown>).something = {
      '400': {
        type: 'modes',
        value: {
          collection: 'brand',
          valueType: 'modes',
          values: {
            cola: {
              collection: 'theme',
              valueType: 'color',
              values: {
                dark: '#731212',
                light: '#4b0101',
              },
            },
            sprite: {
              collection: 'theme',
              valueType: 'color',
              values: {
                dark: '#055737',
                light: '#305c05',
              },
            },
          },
        },
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));
    const lightBranch = byPath.get('semantic.colors.something.400.brand.theme.light');
    const darkBranch = byPath.get('semantic.colors.something.400.brand.theme.dark');
    const selector = byPath.get('semantic.colors.something.400');

    expect(lightBranch).toMatchObject({
      collectionKey: 'brand',
      variableName: 'colors/light/something/400',
    });
    expect(darkBranch).toMatchObject({
      collectionKey: 'brand',
      variableName: 'colors/dark/something/400',
    });
    expect(selector).toMatchObject({
      collectionKey: 'theme',
      valuesByMode: {
        dark: {
          collectionName: 'brand',
          ref: 'colors/dark/something/400',
          type: 'alias',
        },
        light: {
          collectionName: 'brand',
          ref: 'colors/light/something/400',
          type: 'alias',
        },
      },
      variableName: 'colors/something/400',
    });
  });

  it('assigns a fresh opaque compilePlanId for each preview', () => {
    const input = {
      contract: createContract(),
      options: {
        changedPaths: ['semantic.colors.text'],
        target: {
          fileKey: 'file-a',
          kind: 'figma-variables' as const,
        },
      },
    };

    const firstPreview = compileTokenContractPreview(input);
    const secondPreview = compileTokenContractPreview(input);

    expect(firstPreview.plan.compilePlanId).not.toBe(secondPreview.plan.compilePlanId);
    expect(firstPreview.plan.bindingManifestScope).toBe('scoped-patch');
  });

  it('marks an unfiltered preview as a full binding-manifest reconciliation', () => {
    const contract = createContract();
    const target = { fileKey: 'file-a', kind: 'figma-variables' as const };
    const preview = compileTokenContractPreview({ contract, options: { target } });
    const scopedPreview = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['semantic.colors.text'], target },
    });

    expect(preview.plan.bindingManifestScope).toBe('full-reconciliation');
    expect(scopedPreview.plan.compilePlanId).not.toBe(preview.plan.compilePlanId);
    expect(toFigmaApplyPlan(preview).bindingManifestScope).toBe('full-reconciliation');
    expect(toFigmaApplyPlan(scopedPreview).bindingManifestScope).toBe('scoped-patch');
  });

  it('downgrades a partial selection from a full preview to a scoped patch', () => {
    const preview = compileTokenContractPreview({ contract: createContract() });
    const selectedOperationId = preview.plan.applyOperations?.find(
      (operation) => operation.operationType === 'upsert-variable',
    )?.operationId;

    expect(selectedOperationId).toBeDefined();
    const applyPlan = toFigmaApplyPlan(preview, {
      operationIds: selectedOperationId ? [selectedOperationId] : [],
    });

    expect(applyPlan.bindingManifestScope).toBe('scoped-patch');
    expect(applyPlan.applyOperations).not.toHaveLength(preview.plan.applyOperations?.length ?? 0);
  });

  it('emits no variable operations when the persisted projection is already current', () => {
    const contract = createContract();
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);

    const repeatedPreview = compileTokenContractPreview({ contract, existingManifest });

    expect(repeatedPreview.plan.variablesPlan).toHaveLength(
      initialPreview.plan.variablesPlan?.length ?? 0,
    );
    expect(repeatedPreview.plan.applyOperations).toHaveLength(
      initialPreview.plan.applyOperations?.length ?? 0,
    );
  });

  it('retries only failed bindings after a partial commit while retaining required collections and refs', () => {
    const contract = createContract();
    contract.semantic.colors = {
      ...(contract.semantic.colors as Record<string, unknown>),
      text: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'color',
          values: {
            dark: '{core.palette.neutral.900}',
            light: '{core.palette.neutral.900}',
          },
        },
      },
    };
    const initialPreview = compileTokenContractPreview({ contract });
    const collectionsPlan = initialPreview.plan.collectionsPlan ?? [];
    const variablesPlan = initialPreview.plan.variablesPlan ?? [];
    const failedTokenPath = 'semantic.colors.text';
    const themeCollection = collectionsPlan.find((plan) => plan.collectionKey === 'theme');
    const referencePlan = variablesPlan.find(
      (plan) => plan.tokenPath === 'core.palette.neutral.900',
    );
    if (!(themeCollection && referencePlan && initialPreview.plan.compilePlanId))
      throw new Error('Expected theme and palette plans');
    const collectionIds = new Map(
      collectionsPlan.map((plan) => [
        plan.collectionKey,
        `VariableCollectionId:${plan.collectionKey}`,
      ]),
    );
    const partial = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision-a',
      payload: {
        appliedAllOperations: false,
        collectionsPlan,
        compilePlanId: initialPreview.plan.compilePlanId,
        contractRevisionId: 'revision-a',
        fileKey: 'file-a',
        operationResults: [
          ...collectionsPlan
            .filter((plan) => plan.collectionKey !== themeCollection.collectionKey)
            .map((plan) => ({
              collectionId: collectionIds.get(plan.collectionKey) ?? '',
              modeIdsByName: Object.fromEntries(
                plan.modes.map((mode) => [mode, `ModeId:${plan.collectionKey}:${mode}`]),
              ),
              operationId: plan.operationId,
              status: 'updated' as const,
            })),
          ...variablesPlan
            .filter((plan) => plan.tokenPath !== failedTokenPath)
            .map((plan, index) => ({
              collectionId: collectionIds.get(plan.collectionKey) ?? '',
              operationId: plan.operationId,
              status: 'updated' as const,
              variableId: `VariableID:partial:${index}`,
            })),
        ],
        variablesPlan,
      },
      projectId: 'project-a',
    }).manifest;

    const nextPreview = compileTokenContractPreview({ contract, existingManifest: partial });

    expect(partial.hasUnappliedOperations).toBe(true);
    expect(nextPreview.plan.applyOperations).toEqual(
      expect.arrayContaining([
        {
          collectionName: 'theme',
          operationId: themeCollection.operationId,
          operationType: 'upsert-collection',
        },
        {
          operationId: 'variable:semantic.colors.text',
          operationType: 'upsert-variable',
          tokenPath: failedTokenPath,
          variableName: 'colors/text',
        },
      ]),
    );
    expect(nextPreview.plan.variableReferences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          figmaCollectionId: referencePlan.collectionKey
            ? collectionIds.get(referencePlan.collectionKey)
            : undefined,
          figmaVariableId: expect.stringMatching(/^VariableID:partial:/),
          requiredByOperationIds: ['variable:semantic.colors.text'],
          tokenPath: 'core.palette.neutral.900',
        }),
      ]),
    );
  });

  it('selects retired variable cleanup without forcing ordinary variable operations', () => {
    const contract = createContract();
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);
    const tokenPath = 'figma-only.palette-alpha.theme.palette.unknown.100.50';
    existingManifest.retiredVariables = {
      [tokenPath]: {
        figmaCollectionId: 'VariableCollectionId:1',
        figmaVariableId: 'VariableID:retired',
      },
    };

    const preview = compileTokenContractPreview({ contract, existingManifest });
    const operationId = `retired-variable:${tokenPath}`;
    const applyPlan = toFigmaApplyPlan(preview, { operationIds: [operationId] });

    expect(preview.plan.applyOperations).toContainEqual({
      operationId,
      operationType: 'cleanup-retired-variable',
      tokenPath,
    });
    expect(applyPlan.applyOperations).toEqual([
      { operationId, operationType: 'cleanup-retired-variable', tokenPath },
    ]);
    expect(applyPlan.variablesPlan).toEqual([]);
    expect(applyPlan.retiredVariables).toEqual([
      {
        figmaCollectionId: 'VariableCollectionId:1',
        figmaVariableId: 'VariableID:retired',
        tokenPath,
      },
    ]);
  });

  it('does not schedule cleanup for an active alpha proxy restored from legacy metadata', () => {
    const contract = createContract();
    (contract.semantic.colors as Record<string, unknown>).legacy = {
      type: 'color',
      value: {
        alpha: 0.5,
        color: '{core.palette.neutral.100}',
      },
    };
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);
    const activeProxy = initialPreview.plan.variablesPlan?.find(
      (plan) => plan.figmaOnly && plan.materialized,
    );
    if (!activeProxy) throw new Error('Expected an alpha proxy plan');
    existingManifest.retiredVariables = {
      [activeProxy.tokenPath]: {
        figmaCollectionId: 'VariableCollectionId:1',
        figmaVariableId: 'VariableID:legacy-proxy',
      },
    };

    const preview = compileTokenContractPreview({ contract, existingManifest });

    expect(preview.plan.applyOperations).not.toContainEqual(
      expect.objectContaining({ operationId: `retired-variable:${activeProxy.tokenPath}` }),
    );
    expect(preview.plan.retiredVariables).toEqual([]);
  });

  it('emits a desired point patch even without explicit changed paths', () => {
    const contract = createContract();
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);
    contract.core.space = {
      ...contract.core.space,
      '100': { type: 'number', value: 8 },
    };

    const changedPreview = compileTokenContractPreview({ contract, existingManifest });
    const operations = changedPreview.plan.applyOperations ?? [];

    expect(operations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          operationId: 'collection:core',
          operationType: 'upsert-collection',
        }),
        expect.objectContaining({
          operationId: 'variable:core.space.100',
          operationType: 'upsert-variable',
        }),
      ]),
    );
  });

  it('projects only persisted alias dependencies needed by a point patch', () => {
    const contract = createContract();
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);
    contract.semantic.colors = {
      surface: {
        type: 'color',
        value: '{core.palette.neutral.100}',
      },
      text: {
        type: 'color',
        value: '{core.palette.neutral.100}',
      },
    };

    const changedPreview = compileTokenContractPreview({ contract, existingManifest });
    const operationId = 'variable:semantic.colors.text';
    const referenceBinding = existingManifest.variables['core.palette.neutral.100'];
    const applyPlan = toFigmaApplyPlan(changedPreview, { operationIds: [operationId] });

    expect(changedPreview.plan.variableReferences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          figmaCollectionId: referenceBinding?.figmaCollectionId,
          figmaVariableId: referenceBinding?.figmaVariableId,
          requiredByOperationIds: expect.arrayContaining([operationId]),
          tokenPath: 'core.palette.neutral.100',
        }),
      ]),
    );
    expect(applyPlan.variableReferences).toEqual(changedPreview.plan.variableReferences);
    expect(applyPlan.variablesPlan).toHaveLength(1);
  });

  it('emits only the affected variable when Figma scopes change without a value change', () => {
    const contract = createContract();
    contract.metadata = {
      semanticColorScopes: {
        text: ['TEXT_FILL'],
      },
    };
    const initialPreview = compileTokenContractPreview({ contract });
    const existingManifest = createAppliedVariableManifest(initialPreview);
    contract.metadata.semanticColorScopes = {
      text: ['FRAME_FILL'],
    };

    const changedPreview = compileTokenContractPreview({
      contract,
      existingManifest,
      options: { changedPaths: ['metadata.semanticColorScopes.text'] },
    });
    const variableOperations = (changedPreview.plan.applyOperations ?? []).filter(
      (operation) => operation.operationType === 'upsert-variable',
    );
    const changedPlan = changedPreview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'semantic.colors.text',
    );

    expect(variableOperations).toContainEqual(
      expect.objectContaining({ operationId: 'variable:semantic.colors.text' }),
    );
    expect(changedPlan?.scopes).toEqual(['FRAME_FILL']);
  });

  it('filters variable plans by leaf changed path', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
      options: {
        changedPaths: ['semantic.colors.text'],
      },
    });

    const tokenPaths = new Set(preview.plan.variablesPlan?.map((plan) => plan.tokenPath));
    expect(tokenPaths.has('semantic.colors.text')).toBe(true);
    expect(tokenPaths.has('semantic.colors.surface')).toBe(false);
  });

  it('uses a full reconciliation when a changed path was deleted from the contract', () => {
    const contract = createContract();
    Reflect.deleteProperty(contract.semantic.colors, 'text');

    const preview = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['semantic.colors.text'] },
    });

    expect(preview.plan.bindingManifestScope).toBe('full-reconciliation');
    expect(
      preview.plan.variablesPlan?.some((plan) => plan.tokenPath === 'semantic.colors.text'),
    ).toBe(false);
  });

  it('includes dependent aliases when the referenced token path changes', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
      options: {
        changedPaths: ['core.palette.neutral.900'],
      },
    });

    const tokenPaths = new Set(preview.plan.variablesPlan?.map((plan) => plan.tokenPath));
    expect(tokenPaths.has('core.palette.neutral.900')).toBe(true);
    expect(tokenPaths.has('semantic.colors.text')).toBe(true);
    expect(tokenPaths.has('semantic.colors.surface')).toBe(false);
  });

  it('skips unrelated variable plans', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
      options: {
        changedPaths: ['core.space.100'],
      },
    });

    const tokenPaths = new Set(preview.plan.variablesPlan?.map((plan) => plan.tokenPath));
    expect(tokenPaths.has('core.space.100')).toBe(true);
    expect(tokenPaths.has('semantic.colors.text')).toBe(false);
    expect(tokenPaths.has('semantic.colors.surface')).toBe(false);
  });

  it('excludes unrelated styles and component bindings for one changed variable leaf', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithPaintStyles(),
      options: {
        changedPaths: ['core.space.100'],
      },
    });

    expect(preview.plan.paintStylesPlan).toEqual([]);
    expect(preview.plan.componentStyleBindingsPlan).toEqual([]);
  });

  it('includes a style that depends on a changed variable', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithPaintStyles(),
      options: {
        changedPaths: ['core.palette.neutral.900'],
      },
    });

    expect(preview.plan.paintStylesPlan).toEqual([
      expect.objectContaining({
        stylePath: 'semantic.styles.paint.text',
      }),
    ]);
  });

  it('includes a component binding when its referenced style changes', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithPaintStyles(),
      options: {
        changedPaths: ['semantic.styles.paint.surface'],
      },
    });

    expect(preview.plan.componentStyleBindingsPlan).toEqual([
      expect.objectContaining({
        stylePath: 'semantic.styles.paint.surface',
      }),
    ]);
  });

  it('includes the referenced style when a component binding changes', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithPaintStyles(),
      options: {
        changedPaths: ['components.items.button.theme.default.base.root.color-style'],
      },
    });

    expect(preview.plan.paintStylesPlan).toEqual([
      expect.objectContaining({
        stylePath: 'semantic.styles.paint.surface',
      }),
    ]);
    expect(preview.plan.componentStyleBindingsPlan).toEqual([
      expect.objectContaining({
        stylePath: 'semantic.styles.paint.surface',
      }),
    ]);
  });

  it('uses contract-first public names without root core group', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
    });

    const variablesByPath = new Map(
      preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan.variableName]),
    );

    expect(variablesByPath.get('core.space.100')).toBe('space/100');
    expect(variablesByPath.get('core.palette.neutral.100')).toBe('palette/neutral/100');
    expect(variablesByPath.get('components.shared.control.size.md.frame.height')).toBe(
      'shared-components/control/size/md/frame/height',
    );
  });

  it('keeps component size aliases flat and uses the referenced collection modes', () => {
    const contract = createContract();
    const size = contract.components.shared?.control.size.md;
    if (!size || !('frame' in size)) throw new Error('Expected shared control size fixture');
    const frameTokens = size.frame as Record<string, unknown>;
    frameTokens.height = {
      type: 'number',
      value: '{core.space.100}',
    };

    const preview = compileTokenContractPreview({ contract });
    const height = preview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'components.shared.control.size.md.frame.height',
    );

    expect(height).toMatchObject({
      collectionKey: 'core',
      collectionName: 'core',
      resolvedType: 'FLOAT',
      valuesByMode: {
        value: {
          collectionName: 'core',
          ref: 'space/100',
          type: 'alias',
        },
      },
      variableName: 'shared-components/control/size/md/frame/height',
    });
    expect(Object.keys(height?.valuesByMode ?? {})).toEqual(['value']);

    contract.components.items.button = {
      layers: {
        frame: { nodeType: 'FRAME' },
      },
      size: {
        '400': {
          frame: {
            height: {
              type: 'number',
              value: '{core.space.100}',
            },
          },
        },
      },
      theme: {},
    };

    const itemPreview = compileTokenContractPreview({ contract });
    const buttonHeight = itemPreview.plan.variablesPlan?.find(
      (plan) => plan.tokenPath === 'components.items.button.size.400.frame.height',
    );

    expect(buttonHeight).toMatchObject({
      collectionKey: 'core',
      variableName: 'components/button/size/400/frame/height',
    });
  });

  it('includes layout grid styles in compile and apply plans', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithLayoutGrid(),
    });

    expect(preview.plan.layoutGridStylesPlan).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          layoutGrids: expect.arrayContaining([expect.objectContaining({ pattern: 'COLUMNS' })]),
          operationId: 'layout-grid-style:semantic.styles.layout-grid.content',
          styleName: 'content',
          stylePath: 'semantic.styles.layout-grid.content',
        }),
      ]),
    );
    expect(preview.plan.applyOperations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          operationType: 'upsert-layout-grid-style',
          stylePath: 'semantic.styles.layout-grid.content',
        }),
      ]),
    );
    expect(
      preview.plan.variablesPlan?.some(
        (plan) =>
          plan.tokenPath ===
          'components.items.main-layout.theme.default.base.root.layout-grid-style',
      ),
    ).toBe(false);
  });

  it('preserves the audited main-layout selectors and core typography names', () => {
    const preview = compileTokenContractPreview({
      contract: createDefaultTokenContract(),
    });
    const byPath = new Map(preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]));

    expect(byPath.get('components.shared.main-layout.size.base.root.max-width')).toMatchObject({
      collectionKey: 'size-class',
      resolvedType: 'FLOAT',
      valuesByMode: {
        lg: expect.objectContaining({
          ref: 'shared-components/main-layout/size/base/root/max-width/lg',
        }),
        md: expect.objectContaining({
          ref: 'shared-components/main-layout/size/base/root/max-width/md',
        }),
        sm: expect.objectContaining({
          ref: 'shared-components/main-layout/size/base/root/max-width/sm',
        }),
        xl: expect.objectContaining({
          ref: 'shared-components/main-layout/size/base/root/max-width/xl',
        }),
      },
      variableName: 'shared-components/main-layout/size/base/root/max-width',
    });
    expect(byPath.get('core.size.400')).toMatchObject({ scopes: ['WIDTH_HEIGHT'] });
    expect(byPath.get('core.space.100')).toMatchObject({ scopes: ['GAP'] });
    expect(byPath.get('core.radius.200')).toMatchObject({ scopes: ['CORNER_RADIUS'] });
    expect(byPath.get('core.typography.font-family.default')).toMatchObject({
      scopes: ['FONT_FAMILY'],
      variableName: 'typography/font-family/default',
    });
    expect(byPath.get('core.typography.font-size.300')).toMatchObject({
      scopes: ['FONT_SIZE'],
      variableName: 'typography/font-size/300',
    });
  });

  it('uses custom semantic color group scopes', () => {
    const contract = createContract();
    contract.metadata = {
      semanticColorScopes: {
        accent: ['FRAME_FILL', 'TEXT_FILL'],
      },
    };
    contract.semantic.colors = {
      ...contract.semantic.colors,
      accent: {
        primary: {
          type: 'color',
          value: '{core.palette.neutral.100}',
        },
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const plan = preview.plan.variablesPlan?.find(
      (variablePlan) => variablePlan.tokenPath === 'semantic.colors.accent.primary',
    );

    expect(plan).toMatchObject({
      scopes: ['FRAME_FILL', 'TEXT_FILL'],
    });
  });

  it('compiles timing tokens as TIMING variables and marks the required capability', () => {
    const contract = createContract();
    contract.core.timing = {
      fast: {
        type: 'timing',
        value: 120,
      },
    };
    contract.semantic.motion = {
      responsive: {
        type: 'modes',
        value: {
          collection: 'theme',
          valueType: 'timing',
          values: {
            dark: 180,
            light: '{core.timing.fast}',
          },
        },
      },
    };

    const preview = compileTokenContractPreview({ contract });
    const variablesByPath = new Map(
      preview.plan.variablesPlan?.map((plan) => [plan.tokenPath, plan]),
    );

    expect(variablesByPath.get('core.timing.fast')).toMatchObject({
      resolvedType: 'TIMING',
      valuesByMode: {
        value: 120,
      },
    });
    expect(variablesByPath.get('semantic.motion.responsive')).toMatchObject({
      resolvedType: 'TIMING',
      valuesByMode: {
        dark: 180,
        light: {
          ref: 'timing/fast',
          type: 'alias',
        },
      },
    });
    expect(preview.plan.capabilitiesRequired).toEqual({
      supportsTimingVariables: true,
    });
  });
});

describe('agent apply helpers', () => {
  it('selects operation groups and preserves dependency order', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
      options: {
        changedPaths: ['semantic.colors.text'],
      },
    });

    const selectedOperations = selectCompileOperations(preview, {
      operationGroups: ['variables'],
    });

    expect(selectedOperations[0]?.operationType).toBe('upsert-collection');
    expect(
      selectedOperations.some((operation) => operation.operationType === 'upsert-variable'),
    ).toBe(true);
  });

  it('creates a filtered Figma apply plan and agent payload', () => {
    const preview = compileTokenContractPreview({
      contract: createContract(),
      options: {
        changedPaths: ['semantic.colors.text'],
      },
    });
    const variableOperationId = preview.plan.variablesPlan?.[0]?.operationId;
    expect(variableOperationId).toBeDefined();

    const applyPlan = toFigmaApplyPlan(preview, {
      operationIds: [variableOperationId ?? ''],
    });
    const payload = createAgentPreviewPayload(preview);

    expect(
      applyPlan.applyOperations?.some((operation) => operation.operationType === 'upsert-variable'),
    ).toBe(true);
    expect(payload.summary.variables).toBe(preview.plan.variablesPlan?.length);
    expect(payload.operationGroups.length).toBeGreaterThan(0);
  });

  it('does not re-add explicitly deselected style operations through component bindings', () => {
    const preview = compileTokenContractPreview({
      contract: createContractWithLayoutGrid(),
    });
    const contentStyleOperation = preview.plan.layoutGridStylesPlan?.find(
      (plan) => plan.stylePath === 'semantic.styles.layout-grid.content',
    );
    const mainLayoutBindingOperation = preview.plan.componentStyleBindingsPlan?.find(
      (plan) =>
        plan.styleKind === 'layout-grid' &&
        plan.stylePath === 'semantic.styles.layout-grid.content',
    );
    expect(contentStyleOperation).toBeDefined();
    expect(mainLayoutBindingOperation).toBeDefined();

    const applyPlan = toFigmaApplyPlan(preview, {
      operationIds: [mainLayoutBindingOperation?.operationId ?? ''],
    });

    expect(
      applyPlan.layoutGridStylesPlan?.some(
        (plan) => plan.operationId === contentStyleOperation?.operationId,
      ),
    ).toBe(false);
    expect(
      applyPlan.componentStyleBindingsPlan?.some(
        (plan) => plan.operationId === mainLayoutBindingOperation?.operationId,
      ),
    ).toBe(false);
  });

  it('projects persisted style and component node IDs into the apply plan', () => {
    const contract = createContractWithLayoutGrid();
    const initial = compileTokenContractPreview({ contract });
    const style = initial.plan.layoutGridStylesPlan?.[0];
    const componentBinding = initial.plan.componentStyleBindingsPlan?.[0];
    if (!style || !componentBinding) throw new Error('Expected layout-grid plans');

    const existingManifest: TokenFigmaBindingManifest = {
      collections: {},
      componentStyleBindings: {
        [componentBinding.operationId]: {
          appliedNodeIds: ['node:layout'],
          componentName: componentBinding.componentName,
          figmaStyleId: 'style:grid',
          layerName: componentBinding.layerName,
          operationId: componentBinding.operationId,
          status: 'active',
          styleKind: componentBinding.styleKind,
          styleName: componentBinding.styleName,
          stylePath: componentBinding.stylePath,
          tokenPath: componentBinding.tokenPath,
        },
      },
      contractRevisionId: 'revision-a',
      fileKey: 'file-a',
      layoutGridStyles: {
        [style.stylePath]: {
          dependencyPaths: style.dependencyPaths,
          figmaStyleId: 'style:grid',
          status: 'active',
          styleKind: 'layout-grid',
          styleName: style.styleName,
          stylePath: style.stylePath,
          tokenPath: style.tokenPath,
        },
      },
      manifestRevisionId: 'manifest-a',
      projectId: 'project-a',
      textStyles: {},
      updatedAt: '2026-09-04T00:00:00.000Z',
      variables: {},
    };

    const preview = compileTokenContractPreview({ contract, existingManifest });

    expect(preview.plan.layoutGridStylesPlan?.[0]?.existingLayoutGridStyleId).toBe('style:grid');
    expect(preview.plan.componentStyleBindingsPlan?.[0]?.existingNodeIds).toEqual(['node:layout']);
  });
});
