import type { TokenContractValidationIssue, TokenModesValue } from '../contracts';
import { isRecord } from '../internal/json';
import { isTokenLeaf } from '../internal/tokens';
import { createIssue } from './issues';

const typographyVariableProperties = new Set([
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'line-height',
]);
const typographyTextStyleProperties = new Set([
  'text-decoration',
  'text-decoration-style',
  'text-decoration-thickness',
  'text-transform',
]);
const typographyProperties = new Set([
  ...typographyVariableProperties,
  ...typographyTextStyleProperties,
]);

const getModesFinalType = (value: TokenModesValue): TokenModesValue['valueType'] => {
  if (value.valueType !== 'modes') return value.valueType;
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

const isTypographyPreset = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) &&
  (Object.keys(value).some((key) => typographyProperties.has(key)) ||
    Object.values(value).some(
      (propertyValue) =>
        isTokenLeaf(propertyValue) ||
        typeof propertyValue === 'string' ||
        typeof propertyValue === 'number',
    ));

const collectTypographyPropertyIssues = (
  property: string,
  value: unknown,
  path: string,
): TokenContractValidationIssue[] => {
  if (!typographyProperties.has(property)) {
    return [
      createIssue('SCHEMA_INVALID', path, `Unsupported semantic typography property "${property}"`),
    ];
  }
  if (!typographyVariableProperties.has(property)) return [];
  if (!isTokenLeaf(value)) {
    return [createIssue('SCHEMA_INVALID', path, `${property} must be a token definition`)];
  }
  const expectedType =
    property === 'font-family' || property === 'font-style' ? 'string' : 'number';
  const actualType = value.type === 'modes' ? getModesFinalType(value.value) : value.type;
  return actualType === expectedType
    ? []
    : [
        createIssue(
          'TYPE_MISMATCH',
          path,
          `${property} must resolve to ${expectedType}, received ${actualType}`,
        ),
      ];
};

const collectTypographySettingIssues = (
  source: Record<string, unknown>,
  path: string,
): TokenContractValidationIssue[] => {
  const issues: TokenContractValidationIssue[] = [];
  const decoration = source['text-decoration'];
  if (
    decoration !== undefined &&
    !['none', 'strikethrough', 'underline'].includes(String(decoration))
  ) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        `${path}.text-decoration`,
        'text-decoration must be none, underline or strikethrough',
      ),
    );
  }
  const decorationStyle = source['text-decoration-style'];
  if (
    decorationStyle !== undefined &&
    !['dotted', 'solid', 'wavy'].includes(String(decorationStyle))
  ) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        `${path}.text-decoration-style`,
        'text-decoration-style must be solid, dotted or wavy',
      ),
    );
  }
  const decorationThickness = source['text-decoration-thickness'];
  const validThickness =
    decorationThickness === undefined ||
    decorationThickness === 'auto' ||
    (typeof decorationThickness === 'number' &&
      Number.isFinite(decorationThickness) &&
      decorationThickness >= 0) ||
    (typeof decorationThickness === 'string' &&
      /^\d+(?:\.\d+)?(?:px|%)$/.test(decorationThickness));
  if (!validThickness) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        `${path}.text-decoration-thickness`,
        'text-decoration-thickness must be auto, a finite number, px or percent',
      ),
    );
  }
  if (
    (decorationStyle !== undefined || decorationThickness !== undefined) &&
    (decoration === undefined || decoration === 'none')
  ) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        path,
        'Decoration style and thickness require an active text-decoration',
      ),
    );
  }
  const transform = source['text-transform'];
  if (
    transform !== undefined &&
    !['capitalize', 'lowercase', 'none', 'small-caps', 'small-caps-forced', 'uppercase'].includes(
      String(transform),
    )
  ) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        `${path}.text-transform`,
        'text-transform has an unsupported value',
      ),
    );
  }
  return issues;
};

export const collectTypographyPresetIssues = (
  source: unknown,
  path = 'semantic.typography',
): TokenContractValidationIssue[] => {
  if (!isRecord(source)) return [];
  const presetSegments = path
    .replace(/^semantic\.typography\.?/, '')
    .split('.')
    .filter(Boolean);
  if (!isTypographyPreset(source)) {
    return Object.entries(source).flatMap(([key, value]) =>
      collectTypographyPresetIssues(value, `${path}.${key}`),
    );
  }
  const issues = Object.entries(source).flatMap(([property, value]) =>
    collectTypographyPropertyIssues(property, value, `${path}.${property}`),
  );
  if (presetSegments.length < 1) {
    issues.push(
      createIssue('SCHEMA_INVALID', path, 'Semantic typography presets require a category'),
    );
  }
  return [...issues, ...collectTypographySettingIssues(source, path)];
};
