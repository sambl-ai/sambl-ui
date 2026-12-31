import {
  componentStyleDefinition,
  getTokenModeCollections,
  type TokenContractV1,
  type TokenContractValidationIssue,
  type TokenLeaf,
} from '@sambl/token-contract';
import type { UiStyle } from '../types';
import { contractTokenVariable, cssTokenValue, tokenCategory, tokenVariable } from './token-css';
import { finalTokenType } from './token-type';

export type ValueResolver = ReturnType<
  typeof import('@sambl/token-contract').createTokenValueResolver
>;

const modeContexts = (contract: TokenContractV1, path: string): Array<Record<string, string>> => {
  const collections = getTokenModeCollections(contract, path);
  return collections.reduce<Array<Record<string, string>>>(
    (contexts, collection) =>
      contexts.flatMap((context) =>
        (contract.modeCollections[collection]?.modes ?? []).map((mode) => ({
          ...context,
          [collection]: mode,
        })),
      ),
    [{}],
  );
};

export const compileTokenStyle = (
  contract: TokenContractV1,
  resolve: ValueResolver,
  path: string,
  property: string,
  token: TokenLeaf,
  _modeSelectors: Record<string, Record<string, string>>,
): { style: UiStyle; issues: TokenContractValidationIssue[] } => {
  const names = property.startsWith('--') ? [property] : componentStyleDefinition(property)?.css;
  if (!names) {
    return {
      style: {},
      issues: [
        {
          code: 'SCHEMA_INVALID',
          path,
          message: `No CSS mapping for helper property ${property}`,
          severity: 'warning',
        },
      ],
    };
  }
  const issues: TokenContractValidationIssue[] = [];
  const category = tokenCategory(path, token);
  if (!category) {
    return {
      style: {},
      issues: [
        {
          code: 'TYPE_MISMATCH',
          path,
          message: `Cannot expose ${finalTokenType(token)} as a CSS variable`,
          severity: 'warning',
        },
      ],
    };
  }
  for (const context of modeContexts(contract, path)) {
    const resolved = resolve(path, context);
    issues.push(...resolved.issues);
    const value = cssTokenValue(
      contract,
      resolved.value,
      names[0] ?? property,
      finalTokenType(token),
    );
    if (value === undefined) {
      issues.push({
        code: 'TYPE_MISMATCH',
        path,
        message: `Cannot convert ${property} to a CSS value`,
        severity: 'warning',
      });
    }
  }
  const style: UiStyle = {};
  const variable = contractTokenVariable(contract, path) ?? tokenVariable(path, category);
  for (const name of names) style[name] = variable;
  return { style, issues };
};
