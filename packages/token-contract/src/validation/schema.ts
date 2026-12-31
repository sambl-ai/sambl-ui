import type { TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { createIssue } from './issues';

export const collectDisallowedKeyIssues = (
  source: unknown,
  prefix = '',
): TokenContractValidationIssue[] => {
  if (!isRecord(source)) return [];
  return Object.entries(source).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const nested = collectDisallowedKeyIssues(value, path);
    return key === 'mix-blend-mode'
      ? [
          createIssue(
            'SCHEMA_INVALID',
            path,
            'mix-blend-mode is not supported by token contract v1',
          ),
          ...nested,
        ]
      : nested;
  });
};
