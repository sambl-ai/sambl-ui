import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { collectTokenLeafEntries, parseTokenNumberExpression } from '../internal/tokens';
import { createTokenValueResolver, getTokenModeCollections } from '../resolution';
import { createIssue } from './issues';

const expressionContexts = (
  value: unknown,
  context: Readonly<Record<string, string>> = {},
): Readonly<Record<string, string>>[] => {
  if (parseTokenNumberExpression(value)) return [context];
  if (!isRecord(value) || typeof value.collection !== 'string' || !isRecord(value.values))
    return [];
  return Object.entries(value.values).flatMap(([mode, branch]) =>
    expressionContexts(branch, { ...context, [value.collection as string]: mode }),
  );
};

/** Validates arithmetic without evaluating arbitrary JavaScript expressions. */
export const collectNumberExpressionIssues = (
  contract: TokenContractV1,
): TokenContractValidationIssue[] => {
  const resolve = createTokenValueResolver(contract);
  return collectTokenLeafEntries(contract).flatMap(({ path, token }) => {
    if (token.type !== 'number' && token.type !== 'modes') return [];
    if (!expressionContexts(token.value).length) return [];
    const collections = getTokenModeCollections(contract, path);
    if (collections.length > 2)
      return [
        createIssue(
          'MODE_UNSUPPORTED',
          path,
          'Number expressions support at most two mode collections',
        ),
      ];
    const contexts = collections.reduce<Record<string, string>[]>(
      (current, collection) =>
        current.flatMap((context) =>
          (contract.modeCollections[collection]?.modes ?? []).map((mode) => ({
            ...context,
            [collection]: mode,
          })),
        ),
      [{}],
    );
    return contexts.flatMap((context) => {
      const result = resolve(path, context);
      if (result.issues.length) return result.issues;
      return typeof result.value === 'number'
        ? []
        : [createIssue('TYPE_MISMATCH', path, 'Number expression must resolve to a finite number')];
    });
  });
};
