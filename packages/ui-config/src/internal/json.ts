export const sortedEntries = <T>(record: Record<string, T>): Array<[string, T]> =>
  Object.entries(record).sort(([a], [b]) => a.localeCompare(b));

export const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    sortedEntries(value as Record<string, unknown>).map(([key, child]) => [key, stable(child)]),
  );
};

export const json = (value: unknown): string => `${JSON.stringify(stable(value), null, 2)}\n`;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
