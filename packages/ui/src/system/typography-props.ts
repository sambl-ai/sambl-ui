import type { ResponsiveValue, TypographyPreset } from './style-props.types';
import type { SamblSystem } from './system.types';

/** Grouped media props may choose a preset beside ordinary CSS properties. */
export function resolveTypographyPreset(
  preset: ResponsiveValue<TypographyPreset> | undefined,
  props: Record<string, unknown>,
  system: SamblSystem,
): ResponsiveValue<TypographyPreset> | undefined {
  const grouped: Record<string, TypographyPreset> = {};
  for (const [condition, value] of Object.entries(props)) {
    if (!system.conditions?.[condition] || !value || typeof value !== 'object') continue;
    const selected = (value as Record<string, unknown>).preset;
    if (typeof selected === 'string') grouped[condition] = selected as TypographyPreset;
  }
  if (!Object.keys(grouped).length) return preset;
  return { ...(typeof preset === 'string' ? { base: preset } : preset), ...grouped };
}

/** Expand generated typography variables into the same condition map as ordinary style props. */
export function typographyStyleDefaults(
  preset: ResponsiveValue<TypographyPreset> | undefined,
  system: SamblSystem,
): Record<string, unknown> {
  if (!preset) return {};
  if (typeof preset === 'string') return { ...system.typographyValues?.[preset] };

  const result: Record<string, Record<string, string>> = {};
  for (const [condition, name] of Object.entries(preset)) {
    if (condition !== 'base' && !system.conditions?.[condition]) continue;
    const values = name ? system.typographyValues?.[name] : undefined;
    if (!values) continue;
    for (const [property, value] of Object.entries(values)) {
      result[property] ??= {};
      result[property][condition] = value;
    }
  }
  return result;
}

/** Each preset overrides earlier layers, then its own explicit styles take precedence. */
export function resolveTypographyLayers(
  styles: readonly (Record<string, unknown> & { preset?: ResponsiveValue<TypographyPreset> })[],
  system: SamblSystem,
) {
  const layers: Record<string, unknown>[] = [];
  let activePreset: ResponsiveValue<TypographyPreset> | undefined;
  for (const { preset, ...rest } of styles) {
    const selected = resolveTypographyPreset(preset, rest, system);
    if (selected) {
      activePreset = selected;
      layers.push(typographyStyleDefaults(selected, system));
    }
    layers.push(rest);
  }
  return { activePreset, layers };
}
