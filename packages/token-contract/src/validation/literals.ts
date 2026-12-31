import type { TokenContractValidationIssue, TokenLeaf } from '../contracts';
import { isRecord } from '../internal/json';
import { isTokenReferenceValue, parseTokenNumberExpression } from '../internal/tokens';
import { isValidColorLiteral } from './color';
import { createIssue } from './issues';

export const collectLiteralIssues = (
  path: string,
  token: TokenLeaf,
): TokenContractValidationIssue[] => {
  const value = token.value;
  if (
    token.type === 'number' &&
    typeof value !== 'number' &&
    !isTokenReferenceValue(value) &&
    !parseTokenNumberExpression(value)
  ) {
    return [
      createIssue('TYPE_MISMATCH', path, 'Number token requires a finite number or reference'),
    ];
  }
  if (token.type === 'number' && typeof value === 'number' && !Number.isFinite(value)) {
    return [createIssue('TYPE_MISMATCH', path, 'Number token must be finite')];
  }
  if (token.type === 'timing' && typeof value !== 'number' && !isTokenReferenceValue(value)) {
    return [
      createIssue('TYPE_MISMATCH', path, 'Timing token requires a finite number or reference'),
    ];
  }
  if (token.type === 'timing' && typeof value === 'number' && !Number.isFinite(value)) {
    return [createIssue('TYPE_MISMATCH', path, 'Timing token must be finite')];
  }
  if (token.type === 'timing' && typeof value === 'number' && value < 0) {
    return [createIssue('TYPE_MISMATCH', path, 'Timing token must be non-negative')];
  }
  if (token.type === 'string' && typeof value !== 'string') {
    return [createIssue('TYPE_MISMATCH', path, 'String token requires a string or reference')];
  }
  if (token.type === 'boolean' && typeof value !== 'boolean' && !isTokenReferenceValue(value)) {
    return [createIssue('TYPE_MISMATCH', path, 'Boolean token requires a boolean or reference')];
  }
  if (token.type === 'color' && typeof value !== 'string' && !isRecord(value)) {
    return [
      createIssue(
        'TYPE_MISMATCH',
        path,
        'Color token requires a color literal, reference or alpha value',
      ),
    ];
  }
  if (
    token.type === 'color' &&
    typeof value === 'string' &&
    !isTokenReferenceValue(value) &&
    !isValidColorLiteral(value)
  ) {
    return [
      createIssue('TYPE_MISMATCH', path, 'Color token must be HEX, RGB, HSL or a token reference'),
    ];
  }
  if (
    (token.type === 'transform' || token.type === 'box-shadow') &&
    !isRecord(value) &&
    !isTokenReferenceValue(value)
  ) {
    return [
      createIssue('TYPE_MISMATCH', path, `${token.type} token requires an object or reference`),
    ];
  }
  return [];
};
