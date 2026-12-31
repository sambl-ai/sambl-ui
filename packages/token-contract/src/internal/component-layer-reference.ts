/** Layer links accept the token-reference notation and the original bare path syntax. */
export function parseComponentLayerReference(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const path = value.startsWith('{') && value.endsWith('}') ? value.slice(1, -1) : value;
  return /^components\.(items|shared)\.[^.{}]+$/.test(path) ? path : undefined;
}
