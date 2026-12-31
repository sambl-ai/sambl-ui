import type { TokenContractValidationIssue } from '../contracts';

export const createIssue = (
  code: TokenContractValidationIssue['code'],
  path: string,
  message: string,
): TokenContractValidationIssue => ({
  code,
  message,
  path,
  severity: 'error',
});
