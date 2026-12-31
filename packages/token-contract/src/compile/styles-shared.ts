import { isRecord } from '../internal/json';

export const collectStyleObjects = (
  source: unknown,
  prefix: string,
): Array<{ path: string; value: Record<string, unknown> }> => {
  if (!isRecord(source)) return [];

  const isStyleObject = !('type' in source && 'value' in source);
  if (
    isStyleObject &&
    (Array.isArray(source.paints) ||
      Array.isArray(source.effects) ||
      Array.isArray(source.layoutGrids) ||
      Object.values(source).some((value) => isRecord(value) && 'type' in value && 'value' in value))
  ) {
    return [{ path: prefix, value: source }];
  }

  return Object.entries(source).flatMap(([key, value]) =>
    collectStyleObjects(value, prefix ? `${prefix}.${key}` : key),
  );
};

export const toTypographyStyleName = (path: string): string =>
  path.replace(/^semantic\.typography\./, '').replaceAll('.', '/');
