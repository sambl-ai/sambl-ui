import type {
  TokenCompileVariablePlan,
  TokenContractV1,
  TokenFigmaVariableScope,
  TokenLeaf,
} from '../contracts';

const toPathParts = (tokenPath: string): string[] => tokenPath.split('.').filter(Boolean);

const includesPathPart = (tokenPath: string, candidates: readonly string[]): boolean => {
  return toPathParts(tokenPath).some((part) => candidates.includes(part));
};

export const toResolvedType = (token: TokenLeaf): TokenCompileVariablePlan['resolvedType'] => {
  const tokenType = token.type === 'modes' ? token.value.valueType : token.type;
  if (tokenType === 'color') return 'COLOR';
  if (tokenType === 'timing') return 'TIMING';
  if (tokenType === 'number') return 'FLOAT';
  if (tokenType === 'boolean') return 'BOOLEAN';
  return 'STRING';
};

const validScopesByResolvedType: Readonly<
  Partial<Record<TokenCompileVariablePlan['resolvedType'], readonly TokenFigmaVariableScope[]>>
> = {
  COLOR: [
    'ALL_FILLS',
    'ALL_SCOPES',
    'EFFECT_COLOR',
    'FRAME_FILL',
    'SHAPE_FILL',
    'STROKE_COLOR',
    'TEXT_FILL',
  ],
  FLOAT: [
    'ALL_SCOPES',
    'CORNER_RADIUS',
    'EFFECT_FLOAT',
    'FONT_SIZE',
    'FONT_WEIGHT',
    'GAP',
    'LETTER_SPACING',
    'LINE_HEIGHT',
    'OPACITY',
    'PARAGRAPH_INDENT',
    'PARAGRAPH_SPACING',
    'STROKE_FLOAT',
    'TEXT_CONTENT',
    'WIDTH_HEIGHT',
  ],
  STRING: ['ALL_SCOPES', 'FONT_FAMILY', 'FONT_STYLE', 'TEXT_CONTENT'],
};

const individualFillScopes = new Set<TokenFigmaVariableScope>([
  'FRAME_FILL',
  'SHAPE_FILL',
  'TEXT_FILL',
]);

const normalizeFigmaVariableScopes = (
  resolvedType: TokenCompileVariablePlan['resolvedType'],
  scopes: TokenFigmaVariableScope[],
): TokenFigmaVariableScope[] => {
  const validScopes = validScopesByResolvedType[resolvedType];
  if (!validScopes) return [];
  const normalizedScopes = [...new Set(scopes.filter((scope) => validScopes.includes(scope)))];
  if (normalizedScopes.includes('ALL_SCOPES')) return ['ALL_SCOPES'];
  if (resolvedType !== 'COLOR' || !normalizedScopes.includes('ALL_FILLS')) {
    return normalizedScopes;
  }
  return normalizedScopes.filter(
    (scope) => scope === 'ALL_FILLS' || !individualFillScopes.has(scope),
  );
};

const resolveTypographyScope = (tokenPath: string): TokenFigmaVariableScope[] | null => {
  const lastPart = toPathParts(tokenPath).at(-1) ?? '';
  if (
    lastPart === 'font' ||
    lastPart === 'font-family' ||
    includesPathPart(tokenPath, ['family', 'font-family'])
  )
    return ['FONT_FAMILY'];
  if (lastPart === 'font-style' || includesPathPart(tokenPath, ['font-style']))
    return ['FONT_STYLE'];
  if (lastPart === 'font-size' || includesPathPart(tokenPath, ['font-size'])) return ['FONT_SIZE'];
  if (lastPart === 'line-height' || includesPathPart(tokenPath, ['line-height']))
    return ['LINE_HEIGHT'];
  if (lastPart === 'font-weight' || includesPathPart(tokenPath, ['font-weight']))
    return ['FONT_WEIGHT'];
  if (lastPart === 'letter-spacing' || includesPathPart(tokenPath, ['letter-spacing']))
    return ['LETTER_SPACING'];
  if (lastPart === 'paragraph-spacing' || includesPathPart(tokenPath, ['paragraph-spacing']))
    return ['PARAGRAPH_SPACING'];
  if (lastPart === 'paragraph-indent' || includesPathPart(tokenPath, ['paragraph-indent']))
    return ['PARAGRAPH_INDENT'];
  return null;
};

const resolveMainLayoutScopes = (
  tokenPath: string,
  token: TokenLeaf,
): TokenFigmaVariableScope[] | null => {
  if (!tokenPath.startsWith('components.items.main-layout.')) return null;
  const lastPart = toPathParts(tokenPath).at(-1) ?? '';
  if (['current-device', 'current-size-class', 'device-name', 'size-class-name'].includes(lastPart))
    return ['ALL_SCOPES'];
  if (['col-width', 'height', 'max-width', 'min-width', 'width'].includes(lastPart))
    return ['WIDTH_HEIGHT'];
  if (
    ['gutter', 'margin-horizontal', 'margin-vertical'].includes(lastPart) ||
    lastPart.includes('spacing')
  )
    return ['GAP'];
  if (
    token.type === 'boolean' ||
    lastPart.includes('column') ||
    lastPart.includes('count') ||
    lastPart.includes('visible')
  )
    return [];
  return [];
};

const resolveSemanticColorScopes = (
  contract: TokenContractV1,
  tokenPath: string,
  token: TokenLeaf,
): TokenFigmaVariableScope[] | null => {
  const isColorToken =
    token.type === 'color' || (token.type === 'modes' && token.value.valueType === 'color');
  if (!tokenPath.startsWith('semantic.colors.') || !isColorToken) return null;
  if (includesPathPart(tokenPath, ['layer', 'background', 'overlay']))
    return ['FRAME_FILL', 'SHAPE_FILL'];
  if (includesPathPart(tokenPath, ['content'])) return ['SHAPE_FILL', 'TEXT_FILL'];
  if (includesPathPart(tokenPath, ['border'])) return ['SHAPE_FILL', 'STROKE_COLOR'];
  const group = toPathParts(tokenPath).at(2);
  return group ? (contract.metadata?.semanticColorScopes?.[group] ?? null) : null;
};

export const resolveFigmaVariableScopes = (
  contract: TokenContractV1,
  tokenPath: string,
  token: TokenLeaf,
  figmaOnly: boolean,
): TokenFigmaVariableScope[] => {
  if (figmaOnly) return [];
  const normalizeScopes = (scopes: TokenFigmaVariableScope[]): TokenFigmaVariableScope[] =>
    normalizeFigmaVariableScopes(toResolvedType(token), scopes);
  const mainLayoutScopes = resolveMainLayoutScopes(tokenPath, token);
  if (mainLayoutScopes) return normalizeScopes(mainLayoutScopes);
  if (tokenPath.startsWith('components.items.')) return [];
  if (
    includesPathPart(tokenPath, ['palette', 'shared']) ||
    (includesPathPart(tokenPath, ['opacity']) && includesPathPart(tokenPath, ['proxy'])) ||
    includesPathPart(tokenPath, ['platform-proxy', 'proxy'])
  )
    return [];
  const lastPart = toPathParts(tokenPath).at(-1) ?? '';
  if (['device-name', 'platform-name', 'product-name', 'size-class-name'].includes(lastPart))
    return normalizeScopes(['ALL_SCOPES']);
  const typographyScopes = resolveTypographyScope(tokenPath);
  if (typographyScopes) return normalizeScopes(typographyScopes);
  if (tokenPath.startsWith('core.radius.')) return normalizeScopes(['CORNER_RADIUS']);
  if (tokenPath.startsWith('core.size.')) return normalizeScopes(['WIDTH_HEIGHT']);
  if (tokenPath.startsWith('core.space.')) return normalizeScopes(['GAP']);
  if (tokenPath.startsWith('core.stroke.')) return normalizeScopes(['STROKE_FLOAT']);
  if (tokenPath.startsWith('core.opacity.')) return normalizeScopes(['OPACITY']);
  if (includesPathPart(tokenPath, ['effect'])) return [];
  return normalizeScopes(resolveSemanticColorScopes(contract, tokenPath, token) ?? []);
};
