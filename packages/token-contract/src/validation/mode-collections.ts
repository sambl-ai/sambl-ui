import { getMediaCollection, getPlatformCollection } from '../collection-roles';
import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { createIssue } from './issues';

const widthPattern = /^(?:0|[1-9]\d*)(?:\.\d+)?(px|rem|em)$/;

const mediaWidthUnits = (value: unknown, path: string): { path: string; unit: string }[] => {
  if (!isRecord(value)) return [];
  return (['minWidth', 'maxWidth'] as const).flatMap((key) => {
    const width = value[key];
    const unit =
      typeof width === 'number'
        ? 'px'
        : typeof width === 'string'
          ? widthPattern.exec(width)?.[1]
          : undefined;
    return unit ? [{ path: `${path}.${key}`, unit }] : [];
  });
};

const collectMediaUnitIssues = (
  breakpoints: Record<string, unknown>,
  path: string,
): TokenContractValidationIssue[] => {
  const widths = Object.entries(breakpoints).flatMap(([mode, breakpoint]) => {
    const modePath = `${path}.breakpoints.${mode}`;
    if (!isRecord(breakpoint)) return [];
    const platforms = isRecord(breakpoint.platforms) ? breakpoint.platforms : {};
    return [
      ...mediaWidthUnits(breakpoint, modePath),
      ...Object.entries(platforms).flatMap(([platform, bounds]) =>
        mediaWidthUnits(bounds, `${modePath}.platforms.${platform}`),
      ),
    ];
  });
  const expectedUnit = widths[0]?.unit;
  return widths
    .filter(({ unit }) => unit !== expectedUnit)
    .map(({ path: widthPath }) =>
      createIssue(
        'SCHEMA_INVALID',
        widthPath,
        'All breakpoints in one media collection must use the same unit (px, rem or em)',
      ),
    );
};

const collectBoundsIssues = (
  value: unknown,
  path: string,
  requireOne = true,
): TokenContractValidationIssue[] => {
  if (!isRecord(value))
    return [createIssue('SCHEMA_INVALID', path, 'Media bounds must be an object')];
  const issues: TokenContractValidationIssue[] = [];
  for (const key of Object.keys(value)) {
    if (key !== 'minWidth' && key !== 'maxWidth') {
      issues.push(createIssue('SCHEMA_INVALID', `${path}.${key}`, 'Unknown media bound'));
    }
  }
  for (const key of ['minWidth', 'maxWidth'] as const) {
    const width = value[key];
    const valid =
      typeof width === 'number'
        ? Number.isFinite(width) && width >= 0
        : typeof width === 'string' && widthPattern.test(width);
    if (key in value && !valid) {
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          `${path}.${key}`,
          'Expected a non-negative number or a CSS width in px, rem or em',
        ),
      );
    }
  }
  const minUnit = mediaWidthUnits(value, path).find(({ path: key }) =>
    key.endsWith('.minWidth'),
  )?.unit;
  const maxUnit = mediaWidthUnits(value, path).find(({ path: key }) =>
    key.endsWith('.maxWidth'),
  )?.unit;
  if (
    minUnit &&
    minUnit === maxUnit &&
    Number.parseFloat(String(value.minWidth)) > Number.parseFloat(String(value.maxWidth))
  ) {
    issues.push(createIssue('SCHEMA_INVALID', path, 'minWidth cannot exceed maxWidth'));
  }
  if (requireOne && !('minWidth' in value) && !('maxWidth' in value)) {
    issues.push(createIssue('SCHEMA_INVALID', path, 'At least one width bound is required'));
  }
  return issues;
};

const collectBreakpointIssues = (
  contract: TokenContractV1,
  breakpoint: unknown,
  modePath: string,
  active: boolean,
): TokenContractValidationIssue[] => {
  if (!isRecord(breakpoint)) {
    return [createIssue('SCHEMA_INVALID', modePath, 'Media breakpoint must be an object')];
  }
  const issues: TokenContractValidationIssue[] = [];
  const { platforms, ...bounds } = breakpoint;
  const hasBounds = 'minWidth' in bounds || 'maxWidth' in bounds;
  issues.push(...collectBoundsIssues(bounds, modePath, false));
  if (platforms !== undefined) {
    if (!isRecord(platforms)) {
      issues.push(
        createIssue('SCHEMA_INVALID', `${modePath}.platforms`, 'Platforms must be an object'),
      );
    } else {
      for (const [platform, platformBounds] of Object.entries(platforms)) {
        const platformCollection = getPlatformCollection(contract);
        const definitions = Object.values(contract.modeCollections);
        const knownMode = definitions.some((definition) => definition.role !== undefined)
          ? definitions.some((definition) => definition.modes.includes(platform))
          : Boolean(
              platformCollection &&
                contract.modeCollections[platformCollection]?.modes.includes(platform),
            );
        if (active && !knownMode) {
          issues.push(
            createIssue(
              'SCHEMA_INVALID',
              `${modePath}.platforms.${platform}`,
              'Unknown platform mode',
            ),
          );
        }
        issues.push(...collectBoundsIssues(platformBounds, `${modePath}.platforms.${platform}`));
      }
    }
  }
  if (!hasBounds && (!isRecord(platforms) || Object.keys(platforms).length === 0)) {
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        modePath,
        'Media breakpoint requires common or platform bounds',
      ),
    );
  }
  return issues;
};

const collectMediaIssues = (
  contract: TokenContractV1,
  name: string,
  modes: string[],
  media: unknown,
): TokenContractValidationIssue[] => {
  const path = `modeCollections.${name}.media`;
  if (!isRecord(media) || !isRecord(media.breakpoints)) {
    return [createIssue('SCHEMA_INVALID', path, 'Media requires a breakpoints object')];
  }
  const issues: TokenContractValidationIssue[] = [];
  for (const key of Object.keys(media)) {
    if (key !== 'breakpoints')
      issues.push(createIssue('SCHEMA_INVALID', `${path}.${key}`, 'Unknown media property'));
  }
  for (const [mode, breakpoint] of Object.entries(media.breakpoints)) {
    const modePath = `${path}.breakpoints.${mode}`;
    if (!modes.includes(mode))
      issues.push(createIssue('SCHEMA_INVALID', modePath, 'Unknown media mode'));
    issues.push(
      ...collectBreakpointIssues(
        contract,
        breakpoint,
        modePath,
        getMediaCollection(contract) === name,
      ),
    );
  }
  issues.push(...collectMediaUnitIssues(media.breakpoints, path));
  return issues;
};

export const collectModeCollectionIssues = (
  contract: TokenContractV1,
): TokenContractValidationIssue[] => [
  ...collectRoleIssues(contract),
  ...Object.entries(contract.modeCollections).flatMap(([name, definition]) => [
    ...(['core', 'semantic'].includes(name)
      ? [
          createIssue(
            'SCHEMA_INVALID',
            `modeCollections.${name}`,
            `${name} is a reserved collection name`,
          ),
        ]
      : []),
    ...(Object.hasOwn(definition, 'defaultMode')
      ? [
          createIssue(
            'SCHEMA_INVALID',
            `modeCollections.${name}.defaultMode`,
            'The first modes entry is the default mode; defaultMode is not stored',
          ),
        ]
      : []),
    ...(definition.media === undefined
      ? []
      : collectMediaIssues(contract, name, definition.modes, definition.media)),
  ]),
];

const collectRoleIssues = (contract: TokenContractV1): TokenContractValidationIssue[] => {
  const definitions = Object.entries(contract.modeCollections);
  const explicit = definitions.some(([, definition]) => definition.role !== undefined);
  const issues: TokenContractValidationIssue[] = [];
  for (const [name, definition] of definitions) {
    if (
      definition.role !== undefined &&
      definition.role !== null &&
      definition.role !== 'media' &&
      definition.role !== 'platform'
    )
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          `modeCollections.${name}.role`,
          'Expected media, platform or null role',
        ),
      );
  }
  for (const role of ['media', 'platform'] as const) {
    const owners = definitions.filter(
      ([, definition]) =>
        definition.role === role ||
        (!explicit && role === 'media' && definition.media !== undefined),
    );
    for (const [name] of owners.slice(1))
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          `modeCollections.${name}.${explicit ? 'role' : 'media'}`,
          `Only one collection can have the ${role} role`,
        ),
      );
  }
  return issues;
};
