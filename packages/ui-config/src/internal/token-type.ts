import type { TokenLeaf, TokenModesValue, TokenModesValueType } from '@sambl/token-contract';
import { isRecord } from './json';

const nestedMode = (value: unknown): value is TokenModesValue =>
  isRecord(value) && typeof value.collection === 'string' && isRecord(value.values);

export const finalTokenType = (token: TokenLeaf): TokenModesValueType => {
  if (token.type !== 'modes') return token.type;
  let current = token.value;
  while (current.valueType === 'modes') {
    const next = Object.values(current.values).find(nestedMode);
    if (!next) return 'modes';
    current = next;
  }
  return current.valueType;
};
