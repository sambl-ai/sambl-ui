import {
  getTokenModeCollections,
  type TokenContractV1,
  type TokenContractValidationIssue,
} from '@sambl/token-contract';
import type { UiStyle } from '../types';
import { sortedEntries } from './json';
import { addScopedToken, contextsFor } from './scoped-tokens';
import type { ValueResolver } from './style-values';
import { tokenVariable } from './token-css';
import { compileTypographyStyles } from './typography';

type Selectors = Record<string, Record<string, string>>;
const labelCollections = (source: TokenContractV1, path: string) => [
  ...new Set(['style', 'size'].flatMap((key) => getTokenModeCollections(source, `${path}.${key}`))),
];
const variable = (path: string, property: string) =>
  tokenVariable(`${path}.${property}`, 'sambl-label');
function presets(
  source: TokenContractV1,
  resolve: ValueResolver,
  path: string,
  selectors: Selectors,
  diagnostics: TokenContractValidationIssue[],
) {
  const cache = new Map<string, UiStyle>();
  return (context: Record<string, string>) => {
    const style = resolve(`${path}.style`, context);
    const size = resolve(`${path}.size`, context);
    diagnostics.push(...style.issues, ...size.issues);
    const preset = `semantic.typography.${style.value}.${size.value}.default`;
    const existing = cache.get(preset);
    if (existing) return existing;
    const mapped = compileTypographyStyles(source, resolve, { label: preset }, selectors);
    diagnostics.push(...mapped.diagnostics);
    cache.set(preset, mapped.base.label);
    return mapped.base.label;
  };
}
export function labelTypography(
  source: TokenContractV1,
  resolve: ValueResolver,
  path: string,
  selectors: Selectors,
  diagnostics: TokenContractValidationIssue[],
) {
  const collections = labelCollections(source, path);
  const at = presets(source, resolve, path, selectors, diagnostics);
  if (!collections.length) return at({});
  const properties = new Set(
    contextsFor(source, collections).flatMap((context) => Object.keys(at(context))),
  );
  return Object.fromEntries(
    [...properties].map((property) => [property, variable(path, property)]),
  );
}
// Use the same scoped CSS variable cascade as token aliases, including nested mode resets.
export function addLabelVariables(
  source: TokenContractV1,
  resolve: ValueResolver,
  selectors: Selectors,
  mediaOnly: boolean,
  globalCss: Record<string, unknown>,
  diagnostics: TokenContractValidationIssue[],
) {
  for (const [size, entry] of sortedEntries(
    source.components.shared?.['base-component']?.size ?? {},
  )) {
    if (
      !('label' in entry) ||
      !entry.label ||
      !('style' in entry.label) ||
      !('size' in entry.label)
    )
      continue;
    const path = `components.shared.base-component.size.${size}.label`;
    const collections = labelCollections(source, path);
    if (
      !collections.length ||
      (mediaOnly && !collections.some((key) => source.modeCollections[key]?.media))
    )
      continue;
    const at = presets(source, resolve, path, selectors, diagnostics);
    const properties = new Set(
      contextsFor(source, collections).flatMap((context) => Object.keys(at(context))),
    );
    for (const property of properties) {
      const value = (context: Record<string, string>) => {
        const result = at(context)[property];
        return typeof result === 'string' ? result : 'inherit';
      };
      addScopedToken(
        source,
        collections,
        {},
        value,
        globalCss,
        variable(path, property).slice(4, -1),
        selectors,
        path,
        diagnostics,
      );
    }
  }
}
