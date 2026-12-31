import { describe, expect, it } from 'vitest';
import { compileTokenContractPreview, createDefaultTokenContract, type TokenLeaf } from '..';

const variablePaths = (preview: ReturnType<typeof compileTokenContractPreview>): Set<string> =>
  new Set(preview.plan.variablesPlan?.map((plan) => plan.tokenPath) ?? []);

const findVariablePlan = (
  preview: ReturnType<typeof compileTokenContractPreview>,
  tokenPath: string,
) => preview.plan.variablesPlan?.find((plan) => plan.tokenPath === tokenPath);

describe('scoped compiler selection', () => {
  it('keeps recursive modes and alpha proxy plans when their direct source changes', () => {
    const contract = createDefaultTokenContract();
    contract.modeCollections.brand = { modes: ['cola', 'sprite'] };
    contract.core.opacity = {
      ...contract.core.opacity,
      '50': { type: 'number', value: 0.5 },
    };
    contract.semantic.colors = {
      ...contract.semantic.colors,
      alpha: {
        type: 'color',
        value: { alpha: '{core.opacity.50}', color: '{core.palette.neutral.100}' },
      },
      nested: {
        type: 'modes',
        value: {
          collection: 'brand',
          valueType: 'modes',
          values: {
            cola: {
              collection: 'theme',
              valueType: 'color',
              values: {
                dark: '{core.palette.neutral.100}',
                light: '{core.palette.neutral.100}',
              },
            },
            sprite: {
              collection: 'theme',
              valueType: 'color',
              values: {
                dark: '{core.palette.neutral.100}',
                light: '{core.palette.neutral.100}',
              },
            },
          },
        },
      },
    };

    const target = { fileKey: 'file-selection', kind: 'figma-variables' as const };
    const full = compileTokenContractPreview({ contract, options: { target } });
    const scoped = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['core.palette.neutral.100'], target },
    });
    const fullPaths = variablePaths(full);
    const scopedPaths = variablePaths(scoped);

    expect(scopedPaths).toContain('semantic.colors.nested.brand.theme.light');
    expect(scopedPaths).toContain('semantic.colors.nested.brand.theme.dark');
    const alphaProxyPath = [...fullPaths].find((path) => path.endsWith('.palette.neutral.100.50'));
    if (!alphaProxyPath) throw new Error('Missing alpha proxy fixture');
    expect(scopedPaths).toContain(alphaProxyPath);
    expect(scopedPaths).not.toContain('service.defaults.color');
    for (const tokenPath of scopedPaths) {
      expect(fullPaths).toContain(tokenPath);
    }
  });

  it('uses a full variable selection for metadata and mode collection changes', () => {
    const contract = createDefaultTokenContract();
    contract.metadata = {
      ...(contract.metadata ?? {}),
      semanticColorScopes: { text: ['TEXT_FILL'] },
    };
    const full = compileTokenContractPreview({ contract });
    const metadataPatch = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['metadata.semanticColorScopes.text'] },
    });
    const modesPatch = compileTokenContractPreview({
      contract,
      options: { changedPaths: ['modeCollections.theme.modes'] },
    });

    expect(variablePaths(metadataPatch)).toEqual(variablePaths(full));
    expect(variablePaths(modesPatch)).toEqual(variablePaths(full));
    expect(metadataPatch.plan.bindingManifestScope).toBe('scoped-patch');
  });

  it('changes the default mode when mode order changes', () => {
    const contract = createDefaultTokenContract();
    const before = compileTokenContractPreview({ contract });
    contract.modeCollections.theme.modes = ['dark', 'light'];
    const after = compileTokenContractPreview({ contract });
    const beforeTheme = before.plan.collectionsPlan?.find((plan) => plan.collectionKey === 'theme');
    const afterTheme = after.plan.collectionsPlan?.find((plan) => plan.collectionKey === 'theme');

    expect(beforeTheme?.defaultMode).not.toBe(afterTheme?.defaultMode);
  });

  it('changes text style identity when a referenced value resolves differently', () => {
    const contract = createDefaultTokenContract();
    const before = compileTokenContractPreview({ contract });
    const fontSizes = contract.core.typography?.['font-size'] as Record<string, TokenLeaf>;
    const fontSize = fontSizes['350'];
    if (fontSize?.type !== 'number') throw new Error('Missing font size test fixture');
    fontSize.value = 32;

    const after = compileTokenContractPreview({ contract });
    const stylePath = 'semantic.typography.display.350.default';
    expect(findVariablePlan(before, 'core.typography.font-size.350')?.valuesByMode).not.toEqual(
      findVariablePlan(after, 'core.typography.font-size.350')?.valuesByMode,
    );
    expect(before.plan.textStylesPlan?.find((plan) => plan.stylePath === stylePath)).toBeDefined();
  });
});
