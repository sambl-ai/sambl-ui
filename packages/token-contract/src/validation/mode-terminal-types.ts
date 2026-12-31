import type { TokenContractValidationIssue, TokenModesValue } from '../contracts';
import { isRecord } from '../internal/json';

type TerminalModeType = {
  type: Exclude<TokenModesValue['valueType'], 'modes'>;
  path: string;
};

const collectTypes = (value: TokenModesValue, path: string): TerminalModeType[] => {
  if (value.valueType !== 'modes') return [{ type: value.valueType, path: `${path}.valueType` }];
  return Object.entries(value.values).flatMap(([mode, branch]) => {
    const candidate: unknown = branch;
    return isRecord(candidate) &&
      typeof candidate.collection === 'string' &&
      typeof candidate.valueType === 'string' &&
      isRecord(candidate.values)
      ? collectTypes(candidate as TokenModesValue, `${path}.values.${mode}`)
      : [];
  });
};

export const collectMixedModeTypeIssues = (
  value: TokenModesValue,
  path: string,
): TokenContractValidationIssue[] => {
  const types = collectTypes(value, path);
  const first = types[0]?.type;
  return types.slice(1).flatMap((item) =>
    item.type === first
      ? []
      : [
          {
            code: 'TYPE_MISMATCH' as const,
            severity: 'error' as const,
            path: item.path,
            message: `Nested modes terminal type ${item.type} must match ${first}`,
          },
        ],
  );
};
