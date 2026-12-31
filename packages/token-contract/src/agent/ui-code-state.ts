import { UiCodeSelectionError } from './ui-code-errors';
import type { UiCodeApiManifest } from './ui-code-reference';

type Api = UiCodeApiManifest['components'][string];
function flag(key: string, value: string) {
  if (value === 'true') return key;
  if (value === 'false') return `${key}={false}`;
  throw new UiCodeSelectionError(`Invalid boolean ${key}.`);
}
export function propAttribute(api: Api, key: string, value: string, part?: string) {
  const definition = part ? api.partProps?.[part]?.[key] : api.props?.[key];
  if (definition?.type === 'boolean') return flag(key, value);
  if (definition?.type === 'number') return `${key}={${Number(value)}}`;
  return `${key}=${JSON.stringify(value)}`;
}
export function withState(
  code: string,
  api: Api,
  partProps: Record<string, Record<string, string>>,
) {
  let result = code;
  for (const [part, entries] of Object.entries(partProps)) {
    const flags = Object.entries(entries).filter(
      ([key]) => api.partProps?.[part]?.[key]?.type === 'boolean',
    );
    if (!flags.length) continue;
    const tag = `<${api.exportName}.${part}`;
    const start = result.indexOf(`${tag} `);
    if (start < 0) throw new UiCodeSelectionError(`This example has no ${tag.slice(1)}.`);
    const offset = start + tag.length;
    result =
      result.slice(0, offset) +
      ' ' +
      flags.map(([key, value]) => propAttribute(api, key, value, part)).join(' ') +
      result.slice(offset);
  }
  return result;
}
