import type { TokenContractV1, TokenContractValidationIssue, TokenModesValue } from '../contracts';
import { isRecord } from '../internal/json';
import { isValidColorLiteral } from './color';
import { collectMixedModeTypeIssues } from './mode-terminal-types';
import {
  referencedModesValue,
  referenceHasResolvedValue,
  referencePathFromUnknown,
} from './references';

const createIssue = (
  code: TokenContractValidationIssue['code'],
  path: string,
  message: string,
): TokenContractValidationIssue => ({ code, message, path, severity: 'error' });

const isModesValue = (value: unknown): value is TokenModesValue => {
  return (
    isRecord(value) &&
    typeof value.collection === 'string' &&
    typeof value.valueType === 'string' &&
    isRecord(value.values)
  );
};

const isTokenReference = (value: unknown): value is string => {
  return typeof value === 'string' && /^\{[^{}]+\}$/.test(value);
};

const collectModeReferenceIssues = (
  contract: TokenContractV1,
  context: Readonly<Record<string, string>>,
  collectionPath: readonly string[],
  value: unknown,
  valueType: Exclude<TokenModesValue['valueType'], 'modes'>,
  path: string,
): TokenContractValidationIssue[] => {
  const referencedModes = referencedModesValue(contract, value);
  const collection = collectionPath.at(-1) ?? '';
  const mode = context[collection] ?? '';
  if (!referencedModes) {
    const referencePath = referencePathFromUnknown(value);
    if (
      referencePath &&
      !referenceHasResolvedValue(contract, referencePath, valueType, { ...context })
    ) {
      return [
        createIssue(
          'REF_NOT_FOUND',
          path,
          `Referenced source ${referencePath} has no resolved ${valueType} value for ${collection}.${mode}`,
        ),
      ];
    }
    return [];
  }
  const modesMatchPath = (candidate: TokenModesValue, index: number): boolean => {
    const expectedCollection = collectionPath[index];
    if (!expectedCollection || candidate.collection !== expectedCollection) return false;
    const expectedMode = context[expectedCollection];
    if (!expectedMode || !Object.hasOwn(candidate.values, expectedMode)) return false;
    if (index === collectionPath.length - 1) return candidate.valueType !== 'modes';
    const branch = candidate.values[expectedMode];
    return candidate.valueType === 'modes' && isModesValue(branch)
      ? modesMatchPath(branch, index + 1)
      : false;
  };
  if (!modesMatchPath(referencedModes, 0)) {
    const mismatchMessage =
      collectionPath.length === 1
        ? `Mode reference collection ${referencedModes.collection} must match ${collection}`
        : `Mode reference path must match ${collectionPath.join(' → ')}`;
    return [createIssue('SCHEMA_INVALID', path, mismatchMessage)];
  }
  const referencePath = referencePathFromUnknown(value);
  return referencePath &&
    !referenceHasResolvedValue(contract, referencePath, valueType, { ...context })
    ? [
        createIssue(
          'REF_NOT_FOUND',
          path,
          `Referenced source ${referencePath} has no resolved ${valueType} value for ${collection}.${mode}`,
        ),
      ]
    : [];
};

const collectColorCompositeIssues = (
  modeValue: Record<string, unknown>,
  path: string,
): TokenContractValidationIssue[] => {
  const issues: TokenContractValidationIssue[] = [];
  if (typeof modeValue.color !== 'string') {
    issues.push(
      createIssue(
        'TYPE_MISMATCH',
        `${path}.color`,
        'Color mode alpha object requires a color literal or reference',
      ),
    );
  } else if (!isTokenReference(modeValue.color) && !isValidColorLiteral(modeValue.color)) {
    issues.push(
      createIssue(
        'TYPE_MISMATCH',
        `${path}.color`,
        'Color mode value must be HEX, RGB, HSL or a token reference',
      ),
    );
  }

  if (
    typeof modeValue.alpha !== 'number' &&
    !(typeof modeValue.alpha === 'string' && isTokenReference(modeValue.alpha))
  ) {
    issues.push(
      createIssue(
        'TYPE_MISMATCH',
        `${path}.alpha`,
        'Color mode alpha must be a number or core opacity reference',
      ),
    );
  }
  if (
    typeof modeValue.alpha === 'number' &&
    (!Number.isFinite(modeValue.alpha) || modeValue.alpha < 0 || modeValue.alpha > 1)
  ) {
    issues.push(
      createIssue('TYPE_MISMATCH', `${path}.alpha`, 'Color mode alpha must be between 0 and 1'),
    );
  }
  if (
    typeof modeValue.alpha === 'string' &&
    isTokenReference(modeValue.alpha) &&
    !modeValue.alpha.startsWith('{core.opacity.')
  ) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        `${path}.alpha`,
        'Color mode alpha references must target core.opacity tokens',
      ),
    );
  }

  return issues;
};

const collectColorModeValueIssues = (
  modeValue: unknown,
  path: string,
): TokenContractValidationIssue[] => {
  if (typeof modeValue !== 'string' && !isRecord(modeValue)) {
    return [
      createIssue('TYPE_MISMATCH', path, 'Color mode value must be a color literal or reference'),
    ];
  }
  if (isRecord(modeValue)) {
    return collectColorCompositeIssues(modeValue, path);
  }
  if (!isTokenReference(modeValue) && !isValidColorLiteral(modeValue)) {
    return [
      createIssue(
        'TYPE_MISMATCH',
        path,
        'Color mode value must be HEX, RGB, HSL or a token reference',
      ),
    ];
  }
  return [];
};

const collectRawModeValueIssues = (
  valueType: TokenModesValue['valueType'],
  modeValue: unknown,
  path: string,
): TokenContractValidationIssue[] => {
  if (valueType === 'number') {
    if (typeof modeValue === 'number' && Number.isFinite(modeValue)) {
      return [];
    }
    if (
      typeof modeValue === 'string' &&
      (isTokenReference(modeValue) || /\{[^{}]+\}\s*[+\-*/]\s*\d+/.test(modeValue))
    ) {
      return [];
    }
    return [
      createIssue('TYPE_MISMATCH', path, 'Number mode value must be a finite number or reference'),
    ];
  }
  if (valueType === 'timing') {
    if (typeof modeValue === 'number' && Number.isFinite(modeValue) && modeValue >= 0) {
      return [];
    }
    if (isTokenReference(modeValue)) {
      return [];
    }
    return [
      createIssue(
        'TYPE_MISMATCH',
        path,
        'Timing mode value must be a non-negative finite number or reference',
      ),
    ];
  }
  if (valueType === 'boolean' && typeof modeValue !== 'boolean' && !isTokenReference(modeValue)) {
    return [
      createIssue('TYPE_MISMATCH', path, 'Boolean mode value must be a boolean or reference'),
    ];
  }
  if (valueType === 'string' && typeof modeValue !== 'string') {
    return [createIssue('TYPE_MISMATCH', path, 'String mode value must be a string or reference')];
  }
  if (valueType === 'color') {
    return collectColorModeValueIssues(modeValue, path);
  }
  return [];
};

export const collectModesIssues = (
  contract: TokenContractV1,
  value: TokenModesValue,
  path: string,
  ancestorCollections: Set<string> = new Set<string>(),
  ancestorContext: Readonly<Record<string, string>> = {},
  ancestorCollectionPath: readonly string[] = [],
): TokenContractValidationIssue[] => {
  const collection = contract.modeCollections[value.collection];
  if (!collection) {
    return [createIssue('MODE_UNSUPPORTED', path, `Unknown mode collection ${value.collection}`)];
  }
  if (ancestorCollections.has(value.collection)) {
    return [
      createIssue(
        'SCHEMA_INVALID',
        path,
        `Recursive modes cannot repeat collection ${value.collection}`,
      ),
    ];
  }

  const nextAncestors = new Set(ancestorCollections);
  nextAncestors.add(value.collection);
  const nextCollectionPath = [...ancestorCollectionPath, value.collection];
  const issues: TokenContractValidationIssue[] = [];
  if (ancestorCollectionPath.length === 0) {
    issues.push(...collectMixedModeTypeIssues(value, path));
  }
  for (const key of Object.keys(value.values)) {
    if (!collection.modes.includes(key)) {
      issues.push(createIssue('SCHEMA_INVALID', `${path}.values.${key}`, `Unknown mode ${key}`));
    }
  }
  for (const mode of collection.modes) {
    const modeValue = value.values[mode];
    if (modeValue === undefined) {
      issues.push(
        createIssue('SCHEMA_INVALID', `${path}.values.${mode}`, `Missing value for mode ${mode}`),
      );
    } else if (value.valueType === 'modes') {
      if (!isModesValue(modeValue)) {
        issues.push(
          createIssue('TYPE_MISMATCH', `${path}.values.${mode}`, 'Expected nested modes value'),
        );
      } else {
        const nextContext = { ...ancestorContext, [value.collection]: mode };
        issues.push(
          ...collectModesIssues(
            contract,
            modeValue,
            `${path}.values.${mode}`,
            nextAncestors,
            nextContext,
            nextCollectionPath,
          ),
        );
      }
    } else {
      const nextContext = { ...ancestorContext, [value.collection]: mode };
      issues.push(
        ...collectModeReferenceIssues(
          contract,
          nextContext,
          nextCollectionPath,
          modeValue,
          value.valueType,
          `${path}.values.${mode}`,
        ),
        ...collectRawModeValueIssues(value.valueType, modeValue, `${path}.values.${mode}`),
      );
    }
  }
  return issues;
};
