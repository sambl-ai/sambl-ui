import type { TokenContractV1 } from '../contracts';
import {
  createUiCodeReferenceSnapshot,
  linkedPart,
  type UiCodeApiManifest,
  type UiCodeComponentSection,
  type UiCodeComponentSummary,
  type UiCodeReferenceSnapshot,
  uiCodeOwner,
} from './ui-code-reference';

/** Only expose public families. A dotted selector addresses a real part, including nested slots. */
export function matchUiCodeParts(exportName: string, parts: readonly string[], query: string) {
  const key = query.trim().toLowerCase();
  const needle = linkedPart(key)?.path.toLowerCase() ?? key;
  if (!needle) return [];
  const dotted = needle.includes('.');
  return parts.filter((part) =>
    dotted
      ? `${exportName}.${part}`.toLowerCase() === needle
      : part.toLowerCase().includes(needle.replaceAll('-', '')),
  );
}
const priority = { items: 0, library: 1, shared: 2 };
const ordered = (snapshot: UiCodeReferenceSnapshot) =>
  [...snapshot.components].sort(
    (a, b) => a.name.localeCompare(b.name) || priority[a.section] - priority[b.section],
  );

export const searchComponents = (
  snapshot: UiCodeReferenceSnapshot,
  query: string,
  section?: UiCodeComponentSection,
) => {
  const seen = new Set<string>();
  return ordered(snapshot).flatMap(({ name, section: source, dimensions, sizes }) => {
    if (uiCodeOwner(name) !== name || seen.has(name) || (section && source !== section)) return [];
    const api = snapshot.publicApi?.components[name];
    if (
      snapshot.publicApi
        ? !api
        : !section && source === 'shared' && linkedPart(query)?.owner !== name
    )
      return [];
    const matchedParts = api ? matchUiCodeParts(api.exportName, api.parts, query) : [];
    if (
      !name.includes(query) &&
      linkedPart(query)?.owner !== name &&
      !api?.exportName.toLowerCase().includes(query) &&
      !matchedParts.length
    )
      return [];
    seen.add(name);
    return [
      {
        name,
        section: source,
        dimensions,
        sizes,
        ...(matchedParts.length ? { matchedParts } : {}),
      },
    ];
  });
};

/** A bare contract describes recipe names only. Pass the installed API or a snapshot to resolve public part paths. */
export function listUiCodeComponents(
  source: TokenContractV1 | UiCodeReferenceSnapshot,
  query = '',
  publicApi?: UiCodeApiManifest,
): UiCodeComponentSummary[] {
  const snapshot = 'kind' in source ? source : createUiCodeReferenceSnapshot(source, publicApi);
  const needle = query.trim().toLowerCase();
  if (snapshot.publicApi) return searchComponents(snapshot, needle);
  const owner = linkedPart(needle)?.owner ?? needle;
  return ordered(snapshot)
    .filter(
      ({ name }, index, all) =>
        all[index - 1]?.name !== name &&
        uiCodeOwner(name) === name &&
        name.toLowerCase().includes(owner),
    )
    .map(({ section, name, dimensions, sizes }) => ({ section, name, dimensions, sizes }));
}
