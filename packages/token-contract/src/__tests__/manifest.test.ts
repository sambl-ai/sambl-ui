import { describe, expect, it } from 'vitest';
import {
  __resetTokenContractManifestSequenceForTests,
  commitTokenFigmaBindingManifest,
  type TokenFigmaBindingManifestCommitRequest,
} from '..';

const createPayload = (): TokenFigmaBindingManifestCommitRequest => ({
  componentStyleBindingsPlan: [
    {
      componentName: 'button',
      layerName: 'surface',
      operationId: 'component-style:button.surface.color-style',
      styleKind: 'paint',
      styleName: 'surface/default',
      stylePath: 'semantic.styles.paint.surface.default',
      tokenPath: 'components.items.button.theme.default.base.surface.color-style',
    },
  ],
  componentTypographyBindingsPlan: [
    {
      componentName: 'button',
      layerName: 'label',
      operationId: 'component-typography:button.label.typography',
      styleName: 'body/md',
      stylePath: 'semantic.typography.body.md',
      tokenPath: 'components.items.button.theme.default.base.label.typography',
    },
  ],
  compilePlanId: 'compile_id',
  contractRevisionId: 'revision_1',
  effectStylesPlan: [
    {
      dependencyPaths: ['core.opacity.100'],
      effects: [],
      operationId: 'effect-style:shadow.default',
      styleName: 'shadow/default',
      stylePath: 'semantic.styles.effect.shadow.default',
      tokenPath: 'semantic.styles.effect.shadow.default',
    },
  ],
  fileKey: 'file_1',
  operationResults: [
    {
      appliedNodeIds: ['node:surface', 'node:surface-2'],
      operationId: 'component-style:button.surface.color-style',
      status: 'updated',
      styleId: 'style:paint.surface.default',
      styleKind: 'paint',
    },
    {
      appliedNodeIds: ['node:label'],
      operationId: 'component-typography:button.label.typography',
      status: 'updated',
      textStyleId: 'style:text.body.md',
    },
    {
      operationId: 'effect-style:shadow.default',
      status: 'updated',
      styleId: 'style:effect.shadow.default',
      styleKind: 'effect',
    },
    {
      operationId: 'paint-style:surface.default',
      status: 'updated',
      styleId: 'style:paint.surface.default',
      styleKind: 'paint',
    },
  ],
  paintStylesPlan: [
    {
      dependencyPaths: ['core.palette.neutral.100'],
      operationId: 'paint-style:surface.default',
      paints: [],
      styleName: 'surface/default',
      stylePath: 'semantic.styles.paint.surface.default',
      tokenPath: 'semantic.styles.paint.surface.default',
    },
  ],
  textStylesPlan: [
    {
      dependencyPaths: ['core.typography.body.md.font-size'],
      operationId: 'text-style:body.md',
      properties: {},
      styleName: 'body/md',
      stylePath: 'semantic.typography.body.md',
      tokenPath: 'semantic.typography.body.md',
    },
  ],
});

describe('commitTokenFigmaBindingManifest', () => {
  it('removes only deleted or missing retired variable IDs and warns when they remain in use', () => {
    __resetTokenContractManifestSequenceForTests();
    const first = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: createPayload(),
      projectId: 'project_1',
    });
    first.manifest.retiredVariables = {
      'figma-only.palette-alpha.core.palette.neutral.100.50': {
        figmaCollectionId: 'VariableCollectionId:core',
        figmaVariableId: 'VariableID:deleted',
      },
      'figma-only.palette-alpha.core.palette.neutral.200.50': {
        figmaCollectionId: 'VariableCollectionId:core',
        figmaVariableId: 'VariableID:in-use',
      },
    };

    const second = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      existingManifest: first.manifest,
      payload: {
        ...createPayload(),
        retiredVariableResults: [
          {
            status: 'deleted',
            tokenPath: 'figma-only.palette-alpha.core.palette.neutral.100.50',
            variableId: 'VariableID:deleted',
          },
          {
            status: 'in-use',
            tokenPath: 'figma-only.palette-alpha.core.palette.neutral.200.50',
            variableId: 'VariableID:in-use',
          },
          {
            status: 'missing',
            tokenPath: 'figma-only.palette-alpha.core.palette.unknown.50',
            variableId: 'VariableID:unknown',
          },
        ],
      },
      projectId: 'project_1',
    });

    expect(second.manifest.retiredVariables).toEqual({
      'figma-only.palette-alpha.core.palette.neutral.200.50': {
        figmaCollectionId: 'VariableCollectionId:core',
        figmaVariableId: 'VariableID:in-use',
      },
    });
    expect(second.warnings).toEqual([
      expect.objectContaining({
        code: 'STALE_FIGMA_BINDING',
        path: 'figma-only.palette-alpha.core.palette.neutral.200.50',
        severity: 'warning',
      }),
    ]);
  });

  it('drops a retired alpha proxy after its active variable binding succeeds', () => {
    __resetTokenContractManifestSequenceForTests();
    const first = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: createPayload(),
      projectId: 'project_1',
    });
    const tokenPath = 'figma-only.palette-alpha.core.palette.neutral.100.50';
    first.manifest.retiredVariables = {
      [tokenPath]: {
        figmaCollectionId: 'VariableCollectionId:core',
        figmaVariableId: 'VariableID:proxy',
      },
    };
    const variablePlan = {
      aliasPreserved: true,
      codeSyntaxByPlatform: {},
      collectionKey: 'core',
      collectionName: 'core',
      dependencyPaths: ['core.palette.neutral.100'],
      figmaOnly: true,
      inspectorHidden: true,
      materialized: true,
      modeDependencies: [],
      operationId: `variable:${tokenPath}`,
      resolvedType: 'COLOR' as const,
      scopes: [],
      tokenPath,
      tokenType: 'color' as const,
      valuesByMode: { value: { ref: 'core.palette.neutral.100', type: 'alias' as const } },
      variableName: 'figma-only/palette-alpha/core/palette/neutral/100/50',
    };

    const second = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      existingManifest: first.manifest,
      payload: {
        ...createPayload(),
        operationResults: [
          ...createPayload().operationResults,
          {
            collectionId: 'VariableCollectionId:core',
            operationId: variablePlan.operationId,
            status: 'updated',
            variableId: 'VariableID:proxy',
          },
        ],
        variablesPlan: [variablePlan],
      },
      projectId: 'project_1',
    });

    expect(second.manifest.variables[tokenPath]).toMatchObject({
      figmaVariableId: 'VariableID:proxy',
      status: 'active',
    });
    expect(second.manifest.retiredVariables).toEqual({});
  });

  it('keeps the first matching plan when building commit indexes', () => {
    __resetTokenContractManifestSequenceForTests();
    const payload = createPayload();
    payload.componentStyleBindingsPlan = [
      {
        componentName: 'first-button',
        layerName: 'surface',
        operationId: 'component-style:button.surface.color-style',
        styleKind: 'paint',
        styleName: 'surface/default',
        stylePath: 'semantic.styles.paint.surface.default',
        tokenPath: 'components.items.button.theme.default.base.surface.color-style',
      },
      {
        componentName: 'second-button',
        layerName: 'surface',
        operationId: 'component-style:button.surface.color-style',
        styleKind: 'paint',
        styleName: 'surface/default',
        stylePath: 'semantic.styles.paint.surface.default',
        tokenPath: 'components.items.button.theme.default.base.surface.color-style',
      },
    ];
    payload.textStylesPlan = [
      {
        dependencyPaths: ['first.typography.dependency'],
        operationId: 'text-style:first.body.md',
        properties: {},
        styleName: 'body/md',
        stylePath: 'semantic.typography.body.md',
        tokenPath: 'semantic.typography.body.md',
      },
      {
        dependencyPaths: ['second.typography.dependency'],
        operationId: 'text-style:second.body.md',
        properties: {},
        styleName: 'body/md',
        stylePath: 'semantic.typography.body.md',
        tokenPath: 'semantic.typography.body.md',
      },
    ];

    const result = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload,
      projectId: 'project_1',
    });

    expect(
      result.manifest.componentStyleBindings?.['component-style:button.surface.color-style']
        ?.componentName,
    ).toBe('first-button');
    expect(
      result.manifest.componentTypographyBindings?.['component-typography:button.label.typography']
        ?.dependencyPaths,
    ).toEqual(['first.typography.dependency']);
  });

  it('persists surviving compatibility variable bindings from the apply result', () => {
    __resetTokenContractManifestSequenceForTests();
    const result = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: {
        compilePlanId: 'compile_id',
        contractRevisionId: 'revision_1',
        fileKey: 'file_1',
        operationResults: [
          {
            collectionId: 'collection:semantic',
            compatibilityBindings: [
              { figmaCollectionId: 'collection:core', figmaVariableId: 'variable:old-text' },
            ],
            operationId: 'variable:semantic.colors.text',
            status: 'updated',
            variableId: 'variable:new-text',
          },
        ],
        variablesPlan: [
          {
            aliasPreserved: false,
            collectionKey: 'semantic',
            collectionName: 'semantic',
            dependencyPaths: [],
            figmaOnly: false,
            inspectorHidden: false,
            materialized: false,
            modeDependencies: [],
            operationId: 'variable:semantic.colors.text',
            resolvedType: 'COLOR',
            scopes: [],
            tokenPath: 'semantic.colors.text',
            tokenType: 'color',
            valuesByMode: { value: { b: 0, g: 0, r: 0, type: 'color' } },
            variableName: 'colors/text',
          },
        ],
      },
      projectId: 'project_1',
    });

    expect(result.manifest.variables['semantic.colors.text']?.compatibilityBindings).toEqual([
      { figmaCollectionId: 'collection:core', figmaVariableId: 'variable:old-text' },
    ]);
  });

  it('stores Figma style and component binding IDs in the compact manifest', () => {
    __resetTokenContractManifestSequenceForTests();
    const result = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: createPayload(),
      projectId: 'project_1',
    });

    expect(result.diagnostics).toEqual([]);
    expect(result.manifest.compilePlanId).toBe('compile_id');
    expect(result.manifest.effectStyles?.['semantic.styles.effect.shadow.default']).toMatchObject({
      dependencyPaths: ['core.opacity.100'],
      figmaStyleId: 'style:effect.shadow.default',
    });
    expect(result.manifest.paintStyles?.['semantic.styles.paint.surface.default']).toMatchObject({
      figmaStyleId: 'style:paint.surface.default',
      styleKind: 'paint',
    });
    expect(
      result.manifest.componentStyleBindings?.['component-style:button.surface.color-style'],
    ).toMatchObject({
      appliedNodeIds: ['node:surface', 'node:surface-2'],
      componentName: 'button',
      figmaStyleId: 'style:paint.surface.default',
      layerName: 'surface',
    });
    expect(
      result.manifest.componentTypographyBindings?.['component-typography:button.label.typography'],
    ).toMatchObject({
      appliedNodeIds: ['node:label'],
      dependencyPaths: ['core.typography.body.md.font-size'],
      figmaTextStyleId: 'style:text.body.md',
    });
  });

  it('keeps untouched bindings when a partial commit updates another map', () => {
    __resetTokenContractManifestSequenceForTests();
    const first = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: createPayload(),
      projectId: 'project_1',
    });
    const second = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      existingManifest: first.manifest,
      payload: {
        commitScope: 'scoped-patch',
        baseManifestRevisionId: first.manifest.manifestRevisionId,
        compilePlanId: 'compile_id_revision_2',
        contractRevisionId: 'revision_1',
        fileKey: 'file_1',
        operationResults: [
          {
            operationId: 'effect-style:shadow.strong',
            status: 'updated',
            styleId: 'style:effect.shadow.strong',
            styleKind: 'effect',
          },
        ],
        effectStylesPlan: [
          {
            dependencyPaths: ['core.opacity.200'],
            effects: [],
            operationId: 'effect-style:shadow.strong',
            styleName: 'shadow/strong',
            stylePath: 'semantic.styles.effect.shadow.strong',
            tokenPath: 'semantic.styles.effect.shadow.strong',
          },
        ],
      },
      projectId: 'project_1',
    });

    expect(second.diagnostics).toEqual([]);
    expect(
      second.manifest.paintStyles?.['semantic.styles.paint.surface.default']?.figmaStyleId,
    ).toBe('style:paint.surface.default');
    expect(
      second.manifest.componentStyleBindings?.['component-style:button.surface.color-style']
        ?.appliedNodeIds,
    ).toEqual(['node:surface', 'node:surface-2']);
    expect(
      second.manifest.effectStyles?.['semantic.styles.effect.shadow.strong']?.figmaStyleId,
    ).toBe('style:effect.shadow.strong');
    expect(second.manifest.hasUnappliedOperations).toBe(false);
    expect(second.manifest.compilePlanId).toBe('compile_id_revision_2');
  });

  it('rebuilds maps during a full reconciliation and prunes stale bindings', () => {
    __resetTokenContractManifestSequenceForTests();
    const first = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      payload: createPayload(),
      projectId: 'project_1',
    });
    const second = commitTokenFigmaBindingManifest({
      currentRevisionId: 'revision_1',
      existingManifest: first.manifest,
      payload: {
        commitScope: 'full-reconciliation',
        compilePlanId: 'complete_projection_id_2',
        contractRevisionId: 'revision_1',
        fileKey: 'file_1',
        operationResults: [
          {
            operationId: 'paint-style:surface.next',
            status: 'updated',
            styleId: 'style:paint.surface.next',
            styleKind: 'paint',
          },
        ],
        paintStylesPlan: [
          {
            dependencyPaths: [],
            operationId: 'paint-style:surface.next',
            paints: [],
            styleName: 'surface/next',
            stylePath: 'semantic.styles.paint.surface.next',
            tokenPath: 'semantic.styles.paint.surface.next',
          },
        ],
      },
      projectId: 'project_1',
    });

    expect(second.diagnostics).toEqual([]);
    expect(second.manifest.compilePlanId).toBe('complete_projection_id_2');
    expect(second.manifest.hasUnappliedOperations).toBe(false);
    expect(second.manifest.effectStyles).toEqual({});
    expect(second.manifest.componentStyleBindings).toEqual({});
    expect(second.manifest.paintStyles).toEqual({
      'semantic.styles.paint.surface.next': expect.objectContaining({
        figmaStyleId: 'style:paint.surface.next',
      }),
    });
  });
});
