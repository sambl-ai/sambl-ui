import type {
  createTokenValueResolver,
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLeaf,
} from '@sambl/token-contract';
import type { UiSlotStyles, UiStyle } from '../types';
import { isRecord, sortedEntries } from './json';
import { mergeStyle } from './state-style';
import { compileTokenStyle } from './style-values';

const tokenLeaf = (value: unknown): value is TokenLeaf =>
  isRecord(value) && typeof value.type === 'string' && 'value' in value;

export const compileTypographyStyles = (
  contract: TokenContractV1,
  resolve: ReturnType<typeof createTokenValueResolver>,
  mapping: Record<string, string | Record<string, string>>,
  selectors: Record<string, Record<string, string>>,
): {
  base: UiSlotStyles;
  bySize: Record<string, UiSlotStyles>;
  diagnostics: TokenContractValidationIssue[];
} => {
  const base: UiSlotStyles = {};
  const bySize: Record<string, UiSlotStyles> = {};
  const diagnostics: TokenContractValidationIssue[] = [];
  const presetStyle = (path: string): UiStyle => {
    const preset = path.split('.').reduce<unknown>((value, segment) => {
      return isRecord(value) ? value[segment] : undefined;
    }, contract);
    if (!isRecord(preset)) {
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path,
        message: 'Typography preset does not exist',
        severity: 'error',
      });
      return {};
    }
    const style: UiStyle = {};
    for (const [property, value] of sortedEntries(preset)) {
      if (!tokenLeaf(value)) continue;
      const compiled = compileTokenStyle(
        contract,
        resolve,
        `${path}.${property}`,
        property,
        value,
        selectors,
      );
      diagnostics.push(...compiled.issues);
      mergeStyle(style, compiled.style);
    }
    return style;
  };
  for (const [slot, value] of sortedEntries(mapping)) {
    if (typeof value === 'string') {
      base[slot] ??= {};
      mergeStyle(base[slot], presetStyle(value));
      continue;
    }
    for (const [size, path] of sortedEntries(value)) {
      bySize[size] ??= {};
      bySize[size][slot] ??= {};
      mergeStyle(bySize[size][slot], presetStyle(path));
    }
  }
  return { base, bySize, diagnostics };
};
