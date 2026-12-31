import {
  type UiCodeApiManifest,
  type UiCodeComponentReference,
  uiCodeRecipeParts,
} from '@sambl/token-contract/ui-code';

export const titleCase = (name: string): string =>
  name.replace(/(^|-)([a-z0-9])/g, (_match, _separator: string, letter: string) =>
    letter.toUpperCase(),
  );

export const sectionTitle: Record<UiCodeComponentReference['section'], string> = {
  items: 'Components',
  shared: 'Shared foundations',
  library: 'Library primitives',
};
export function usageName(name: string) {
  return titleCase(name);
}
export function usageParts(name: string, parts: readonly string[]) {
  return parts.map((part) => `${usageName(name)}.${part}`);
}

export function relationLabels(component: UiCodeComponentReference, api?: UiCodeApiManifest) {
  const parts = uiCodeRecipeParts(component, api);
  function label(link: UiCodeComponentReference['composes'][number]) {
    const key = `${link.section}.${link.component}`;
    return parts[key] ?? api?.components[link.component]?.exportName ?? `Recipe ${key}`;
  }
  return [
    ...component.composes.map((link) => `${link.layer} → ${label(link)}`),
    ...component.usedBy.map((link) => `${label(link)} → ${link.layer}`),
  ];
}
