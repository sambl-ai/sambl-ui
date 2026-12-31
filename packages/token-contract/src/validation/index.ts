import { componentStyleDefinition } from '../component-styles';
import type {
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLeaf,
  TokenModesValue,
  TokenValidationResult,
} from '../contracts';
import { componentStructureIssue } from '../internal/component-structure';
import { getValueByPath, isRecord } from '../internal/json';
import { collectReferencePaths, collectTokenLeafEntries, isTokenLeaf } from '../internal/tokens';
import { collectCollectionMigrationIssues } from './collection-migrations';
import { isValidColorLiteral } from './color';
import { collectComponentCategoryIssues } from './component-categories';
import { collectComponentLayerIssues } from './component-layers';
import { collectComponentRuleIssues } from './component-rules';
import { createIssue } from './issues';
import { collectLiteralIssues } from './literals';
import { collectModeCollectionIssues } from './mode-collections';
import { collectModesIssues } from './modes';
import { collectNumberExpressionIssues } from './number-expressions';
import { referenceHasResolvedValue } from './references';
import { collectDisallowedKeyIssues } from './schema';
import { collectStateIssues } from './states';
import { acceptsComponentScalar } from './style-scalar';
import { collectTypographyPresetIssues } from './typography';

export { isValidColorLiteral, type ParsedColorLiteral, parseColorLiteral } from './color';

const isTokenReference = (value: unknown): value is `{${string}}` => {
  return typeof value === 'string' && /^\{[^{}]+\}$/.test(value);
};

function styleIssues(contract: TokenContractV1, path: string, token: TokenLeaf) {
  const issues: TokenContractValidationIssue[] = [];
  const style =
    /^components\.(?:items|shared)\.[^.]+\.(size\.[^.]+|theme\.[^.]+\.(?:base|variants\.[^.]+)|states\.[^.]+)\.([^.]+)\.([^.]+)$/.exec(
      path,
    );
  if (style) {
    const definition = componentStyleDefinition(style[3], style[2]);
    const type = token.type === 'modes' ? getModesFinalType(token.value) : token.type;
    if (
      definition &&
      (type === 'modes' ||
        !definition.types.includes(type) ||
        ((type === 'string' || type === 'number') &&
          !acceptsComponentScalar(contract, style[3], token.value, style[2], type === 'number')))
    )
      issues.push(
        createIssue(
          'TYPE_MISMATCH',
          path,
          `${style[3]} requires ${definition.types.join(' or ')} values`,
        ),
      );
    if (
      definition &&
      !definition.sections.includes(style[1].startsWith('size.') ? 'size' : 'theme')
    )
      issues.push(
        createIssue('SCHEMA_INVALID', path, `${style[3]} belongs in the theme or a state`),
      );
  }

  return issues;
}

const collectLeafIssues = (contract: TokenContractV1): TokenContractValidationIssue[] => {
  return collectTokenLeafEntries(contract).flatMap(({ path, token }) => {
    const issues: TokenContractValidationIssue[] = [];
    if (token.type === 'modes') {
      issues.push(...collectModesIssues(contract, token.value, `${path}.value`));
    } else {
      issues.push(...collectLiteralIssues(path, token));
    }

    issues.push(...styleIssues(contract, path, token));
    const references = collectReferencePaths(token.value);
    if (references.length > 0 && path.startsWith('core.') && !path.startsWith('core.palette.')) {
      issues.push(createIssue('SCHEMA_INVALID', path, 'Core tokens cannot reference other tokens'));
    }
    if (token.type === 'modes' && path.startsWith('core.') && !path.startsWith('core.palette.')) {
      issues.push(createIssue('SCHEMA_INVALID', path, 'Only core.palette can use modes values'));
    }

    if (token.type === 'color' && isRecord(token.value) && typeof token.value.color !== 'string') {
      issues.push(
        createIssue(
          'TYPE_MISMATCH',
          `${path}.value.color`,
          'Color token alpha object requires a color literal or reference',
        ),
      );
    }

    if (
      token.type === 'color' &&
      isRecord(token.value) &&
      typeof token.value.color === 'string' &&
      !isTokenReference(token.value.color) &&
      !isValidColorLiteral(token.value.color)
    ) {
      issues.push(
        createIssue(
          'TYPE_MISMATCH',
          `${path}.value.color`,
          'Color token must be HEX, RGB, HSL or a token reference',
        ),
      );
    }

    if (
      token.type === 'color' &&
      isRecord(token.value) &&
      typeof token.value.alpha === 'number' &&
      (token.value.alpha < 0 || token.value.alpha > 1)
    ) {
      issues.push(
        createIssue('TYPE_MISMATCH', `${path}.value.alpha`, 'Color alpha must be between 0 and 1'),
      );
    }

    if (
      path.startsWith('core.opacity.') &&
      token.type === 'number' &&
      typeof token.value === 'number' &&
      (token.value < 0 || token.value > 1)
    ) {
      issues.push(
        createIssue('TYPE_MISMATCH', path, 'Core opacity tokens must be between 0 and 1'),
      );
    }

    if (
      token.type === 'color' &&
      isRecord(token.value) &&
      isTokenReference(token.value.alpha) &&
      !token.value.alpha.startsWith('{core.opacity.')
    ) {
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          `${path}.value.alpha`,
          'Color alpha references must target core.opacity tokens',
        ),
      );
    }

    return issues;
  });
};

const collectSingleReferenceIssues = (
  contract: TokenContractV1,
  path: string,
  token: TokenLeaf,
  reference: string,
): TokenContractValidationIssue[] => {
  const referencedValue = getValueByPath(contract, reference);
  if (
    (path.startsWith('semantic.typography.') &&
      !reference.startsWith('core.typography.') &&
      !reference.startsWith('semantic.typography.')) ||
    (path.startsWith('semantic.') && reference.startsWith('components.')) ||
    (path.startsWith('components.items.') && reference.startsWith('components.items.'))
  ) {
    return [
      createIssue(
        'SCHEMA_INVALID',
        path,
        `Reference ${reference} is outside the allowed dependency scope`,
      ),
    ];
  }
  if (!isTokenLeaf(referencedValue)) {
    if (reference.startsWith('semantic.styles.') && isRecord(referencedValue)) {
      return [];
    }
    return [createIssue('REF_NOT_FOUND', path, `Reference ${reference} does not exist`)];
  }
  if (token.type === 'modes' || !isTokenReference(token.value)) {
    return [];
  }
  const referenceType =
    referencedValue.type === 'modes'
      ? getModesFinalType(referencedValue.value)
      : referencedValue.type;
  if (token.type === referenceType) {
    if (
      isTokenReference(token.value) &&
      !referenceHasResolvedValue(contract, reference, token.type)
    ) {
      return [
        createIssue(
          'REF_NOT_FOUND',
          path,
          `Referenced source ${reference} has no resolved ${token.type} value`,
        ),
      ];
    }
    return [];
  }
  return [
    createIssue(
      'TYPE_MISMATCH',
      path,
      `Reference ${reference} resolves to ${referenceType}, expected ${token.type}`,
    ),
  ];
};

const getModesFinalType = (value: TokenModesValue): TokenModesValue['valueType'] => {
  if (value.valueType !== 'modes') {
    return value.valueType;
  }
  const nested = Object.values(value.values).find(
    (item): item is TokenModesValue =>
      isRecord(item) &&
      'collection' in item &&
      'valueType' in item &&
      'values' in item &&
      typeof item.collection === 'string' &&
      typeof item.valueType === 'string' &&
      isRecord(item.values),
  );
  return nested ? getModesFinalType(nested) : 'modes';
};

const collectReferenceIssues = (contract: TokenContractV1): TokenContractValidationIssue[] => {
  const leaves = collectTokenLeafEntries(contract);
  const issues: TokenContractValidationIssue[] = [];
  const graph = new Map<string, string[]>();

  for (const { path, token } of leaves) {
    const references = collectReferencePaths(token.value);
    graph.set(path, references);
    for (const reference of references) {
      issues.push(...collectSingleReferenceIssues(contract, path, token, reference));
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (path: string): boolean => {
    if (visiting.has(path)) {
      return true;
    }
    if (visited.has(path)) {
      return false;
    }
    visiting.add(path);
    for (const next of graph.get(path) ?? []) {
      if (visit(next)) {
        return true;
      }
    }
    visiting.delete(path);
    visited.add(path);
    return false;
  };

  for (const path of graph.keys()) {
    if (visit(path)) {
      issues.push(createIssue('CYCLE_DETECTED', path, `Reference cycle detected at ${path}`));
      break;
    }
  }
  return issues;
};
export const validateTokenContract = (contract: TokenContractV1): TokenValidationResult => {
  const structuralIssue = componentStructureIssue(contract.components);
  if (structuralIssue) return { valid: false, issues: [structuralIssue] };
  const issues = [
    ...collectModeCollectionIssues(contract),
    ...collectCollectionMigrationIssues(contract),
    ...collectDisallowedKeyIssues(contract),
    ...collectTypographyPresetIssues(contract.semantic.typography),
    ...collectStateIssues(contract),
    ...collectComponentCategoryIssues(contract.components),
    ...collectComponentLayerIssues(contract),
    ...collectComponentRuleIssues(contract),
    ...collectLeafIssues(contract),
    ...collectNumberExpressionIssues(contract),
    ...collectReferenceIssues(contract),
  ];
  return {
    issues,
    valid: issues.every((issue) => issue.severity !== 'error'),
  };
};
