import type { TokenComponentSharedValue, TokenComponentValue, TokenLeaf } from '../contracts';
import {
  type ComponentSelector,
  canonicalComponentSelector,
  parseComponentSelector,
} from './component-selectors';
import { isTokenLeaf } from './tokens';

export type ComponentDefinition = TokenComponentValue | TokenComponentSharedValue;
export type ComponentRuleAssignment = { layer: string; property: string; token: TokenLeaf };
export type ComponentRule = {
  assignments: ComponentRuleAssignment[];
  conditions: ComponentSelector;
  path: string;
  phase: number;
  selector: string;
  theme: string | null;
};

export const collectComponentRuleAssignments = (layers: unknown): ComponentRuleAssignment[] => {
  if (!layers || typeof layers !== 'object') return [];
  return Object.entries(layers).flatMap(([layer, properties]) => {
    if (!properties || typeof properties !== 'object' || layer === 'extends') return [];
    return Object.entries(properties).flatMap(([property, token]) =>
      isTokenLeaf(token) ? [{ layer, property, token }] : [],
    );
  });
};

export const collectComponentRules = (
  component: ComponentDefinition,
  prefix: string,
): ComponentRule[] => {
  const rules: ComponentRule[] = [];
  const add = (
    layers: unknown,
    path: string,
    phase: number,
    conditions: ComponentSelector,
    theme: string | null,
  ) => {
    rules.push({
      assignments: collectComponentRuleAssignments(layers),
      conditions,
      path,
      phase,
      selector: canonicalComponentSelector(conditions),
      theme,
    });
  };
  for (const [theme, recipe] of Object.entries(component.theme ?? {})) {
    add(recipe.base, `${prefix}.theme.${theme}.base`, 0, new Map(), theme);
    for (const [selector, layers] of Object.entries(recipe.variants ?? {})) {
      const conditions =
        component.dimensions === undefined
          ? new Map([['variant', selector]])
          : parseComponentSelector(selector);
      if (conditions)
        add(layers, `${prefix}.theme.${theme}.variants.${selector}`, 1, conditions, theme);
    }
  }
  for (const [selector, layers] of Object.entries(component.states ?? {})) {
    const conditions = parseComponentSelector(selector);
    if (conditions) add(layers, `${prefix}.states.${selector}`, 2, conditions, null);
  }
  return rules.sort(
    (left, right) =>
      left.phase - right.phase ||
      left.conditions.size - right.conditions.size ||
      left.selector.localeCompare(right.selector) ||
      left.path.localeCompare(right.path),
  );
};
