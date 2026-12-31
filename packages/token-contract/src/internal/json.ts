export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const cloneJsonValue = <T>(value: T): T => {
  return JSON.parse(JSON.stringify(value)) as T;
};

const sortJsonKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortJsonKeys);
  if (!isRecord(value)) return value;
  const sorted: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(value).sort()) sorted[key] = sortJsonKeys(value[key]);
  return sorted;
};

/** Canonical JSON contract data: object key order is irrelevant; array order is not. */
export const canonicalJsonValue = (value: unknown): string => {
  const encoded = JSON.stringify(sortJsonKeys(value));
  if (encoded === undefined) throw new TypeError('Expected a JSON value');
  return encoded;
};

export const getValueByPath = (source: unknown, path: string): unknown => {
  const parts = path.split('.').filter(Boolean);
  let current = source;
  for (const part of parts) {
    if (!isRecord(current)) return undefined;
    current = current[part];
  }
  return current;
};
