import type { UiComponentConfig, UiConfig, UiConfigDiagnostic, UiSlotStyles } from '../types';
import { json } from './json';
import { mergeStyle } from './state-style';

function flattenTextStyles(styles: UiSlotStyles) {
  const { text, root, ...rest } = styles;
  if (!text) return styles;
  const merged = structuredClone(text);
  if (root) mergeStyle(merged, root);
  return { ...rest, root: merged };
}

// Existing projects can still supply styles for the former text span.
// Keep explicit root overrides when both slots define the same property.
function flattenSemanticText(component: UiComponentConfig): UiComponentConfig {
  const result = { ...component };
  if (component.base) result.base = flattenTextStyles(component.base);
  if (component.typography?.text) {
    const { text, root, ...rest } = component.typography;
    result.typography = {
      ...rest,
      root:
        typeof text === 'object' && typeof root === 'object'
          ? { ...text, ...root }
          : (root ?? text),
    };
  }
  if (component.variants)
    result.variants = Object.fromEntries(
      Object.entries(component.variants).map(([axis, values]) => [
        axis,
        Object.fromEntries(
          Object.entries(values).map(([value, styles]) => [value, flattenTextStyles(styles)]),
        ),
      ]),
    );
  return result;
}

/** Migrate Semantic Text without changing other authored style axes. */
export function migrateLegacyUiConfig(config: UiConfig): {
  config: UiConfig;
  diagnostics: UiConfigDiagnostic[];
} {
  const semanticText = config.components?.['semantic-text'];
  if (!semanticText) return { config, diagnostics: [] };
  const legacyVariants = semanticText.variants?.style;
  const legacyDefault = semanticText.defaultVariants?.style;
  const diagnostics: UiConfigDiagnostic[] = [];
  const conflict = (path: string) =>
    diagnostics.push({
      code: 'SCHEMA_INVALID',
      path: `config.components.semantic-text.${path}`,
      message: 'Semantic Text style/variant migration conflict; choose one value explicitly',
      severity: 'error',
    });
  const next = { ...semanticText };
  if (legacyVariants) {
    const { style: _style, ...variants } = semanticText.variants ?? {};
    const existing = variants.variant ?? {};
    for (const [value, styles] of Object.entries(legacyVariants))
      if (Object.hasOwn(existing, value) && json(existing[value]) !== json(styles))
        conflict(`variants.variant.${value}`);
    next.variants = { ...variants, variant: { ...legacyVariants, ...existing } };
  }
  if (legacyDefault !== undefined) {
    const { style: _style, ...defaults } = semanticText.defaultVariants ?? {};
    if (defaults.variant !== undefined && defaults.variant !== legacyDefault)
      conflict('defaultVariants.variant');
    next.defaultVariants = { ...defaults, variant: defaults.variant ?? legacyDefault };
  }
  if (semanticText.typographyAxis === 'style') next.typographyAxis = 'variant';
  return {
    config: {
      ...config,
      components: { ...config.components, 'semantic-text': flattenSemanticText(next) },
    },
    diagnostics,
  };
}
