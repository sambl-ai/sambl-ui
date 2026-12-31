import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { chipIntents, chipLayouts, validChipChoices } from '../internal/chip-axes';
import {
  type ComponentDefinition,
  type ComponentRule,
  collectComponentRules,
} from '../internal/component-rules';
import {
  componentSelectorsOverlap,
  isComponentSelectorSegment,
  parseComponentSelector,
} from '../internal/component-selectors';
import { isRecord } from '../internal/json';
import { isTokenLeaf } from '../internal/tokens';
import { createIssue } from './issues';

const problem = (path: string, message: string) => createIssue('SCHEMA_INVALID', path, message);

const validateSizeBranch = (layers: unknown, path: string): TokenContractValidationIssue[] => {
  if (!isRecord(layers) || isTokenLeaf(layers))
    return [problem(path, 'Size branch must contain layers')];
  return Object.entries(layers).flatMap(([layer, properties]) => {
    if (layer === 'extends') return [];
    const layerPath = `${path}.${layer}`;
    if (!isRecord(properties) || isTokenLeaf(properties))
      return [problem(layerPath, 'Layer must contain token properties')];
    return Object.entries(properties).flatMap(([property, token]) =>
      isTokenLeaf(token)
        ? []
        : [problem(`${layerPath}.${property}`, 'Size property must be a token leaf')],
    );
  });
};

const validateSize = (
  component: ComponentDefinition,
  prefix: string,
): TokenContractValidationIssue[] => {
  const size = component.size;
  const keys = Object.keys(size);
  if (keys.length === 0) return [];
  const issues: TokenContractValidationIssue[] = [];
  const hasBase = Object.hasOwn(size, 'base');
  if ((hasBase && keys.length !== 1) || (!hasBase && keys.length < 2))
    issues.push(problem(`${prefix}.size`, 'Use only size.base or at least two named sizes'));
  const named = keys.filter((key) => key !== 'base');
  if (named.some((key) => /^\d+$/.test(key)) && named.some((key) => !/^\d+$/.test(key)))
    issues.push(problem(`${prefix}.size`, 'Do not mix numeric and named size keys'));
  for (const [sizeKey, layers] of Object.entries(size))
    issues.push(...validateSizeBranch(layers, `${prefix}.size.${sizeKey}`));
  return issues;
};

const validateDimensions = (
  component: ComponentDefinition,
  prefix: string,
  contract: TokenContractV1,
): TokenContractValidationIssue[] => {
  const dimensions = component.dimensions ?? {};
  const issues: TokenContractValidationIssue[] = [];
  const order = Array.isArray(component.dimensionOrder) ? component.dimensionOrder : [];
  if (
    !Array.isArray(component.dimensionOrder) ||
    new Set(order).size !== order.length ||
    order.length !== Object.keys(dimensions).length ||
    order.some((key) => !Object.hasOwn(dimensions, key))
  )
    issues.push(
      problem(
        `${prefix}.dimensionOrder`,
        'dimensionOrder must contain every declared dimension exactly once',
      ),
    );
  for (const [group, values] of Object.entries(dimensions)) {
    if (
      !isComponentSelectorSegment(group) ||
      Object.hasOwn(contract.components.stateSchema?.groups ?? {}, group)
    )
      issues.push(
        problem(
          `${prefix}.dimensions.${group}`,
          'Dimension names must be valid selector segments and cannot overlap state groups',
        ),
      );
    if (
      !Array.isArray(values) ||
      !values.length ||
      values.some((value) => typeof value !== 'string' || !isComponentSelectorSegment(value)) ||
      new Set(values).size !== values.length
    )
      issues.push(
        problem(
          `${prefix}.dimensions.${group}`,
          'A dimension requires unique nonempty selector values',
        ),
      );
  }
  for (const name of Object.keys(component.theme ?? {})) {
    if (name !== 'default')
      issues.push(
        problem(
          `${prefix}.theme.${name}`,
          'Declared-dimension recipes use theme.default; visual modes belong in token values',
        ),
      );
  }
  return issues;
};

const validateSelector = (
  selector: string,
  isState: boolean,
  component: ComponentDefinition,
  contract: TokenContractV1,
  path: string,
): TokenContractValidationIssue[] => {
  const parsed = parseComponentSelector(selector);
  if (!parsed)
    return [problem(path, 'Selector must contain unique group=value conditions separated by |')];
  const issues: TokenContractValidationIssue[] = [];
  let hasState = false;
  for (const [group, value] of parsed) {
    const dimension = component.dimensions?.[group];
    if (Array.isArray(dimension)) {
      if (!dimension.includes(value))
        issues.push(problem(path, `Unknown dimension value ${group}=${value}`));
    } else if (
      isState &&
      Object.hasOwn(contract.components.stateSchema?.groups[group]?.values ?? {}, value)
    )
      hasState = true;
    else
      issues.push(
        problem(
          path,
          `Unknown ${isState ? 'dimension or state' : 'dimension'} selector ${group}=${value}`,
        ),
      );
  }
  if (isState && !hasState)
    issues.push(problem(path, 'A state rule must include at least one declared state condition'));
  return issues;
};

/** Index assignments by phase/specificity/property; unrelated layers never enter comparisons. */
const collectAmbiguousRules = (rules: readonly ComponentRule[]): TokenContractValidationIssue[] => {
  const index = new Map<string, ComponentRule[]>();
  const issues: TokenContractValidationIssue[] = [];
  const reported = new Set<string>();
  for (const rule of rules) {
    for (const assignment of rule.assignments) {
      const key = `${rule.theme ?? '*'}\u0000${rule.phase}\u0000${rule.conditions.size}\u0000${assignment.layer}\u0000${assignment.property}`;
      const previous = index.get(key) ?? [];
      const conflicting = previous.find((other) =>
        componentSelectorsOverlap(other.conditions, rule.conditions),
      );
      if (conflicting && !reported.has(rule.path)) {
        reported.add(rule.path);
        issues.push(
          problem(
            rule.path,
            `Ambiguous equally specific rule for ${assignment.layer}/${assignment.property}; also set by ${conflicting.path}`,
          ),
        );
      }
      previous.push(rule);
      index.set(key, previous);
    }
  }
  return issues;
};

function validateChips(
  component: ComponentDefinition,
  prefix: string,
  name: string,
  contract: TokenContractV1,
) {
  if (name !== 'chip' && name !== 'chips') return [];
  const { intent, layout } = component.dimensions ?? {};
  const issues: TokenContractValidationIssue[] = [];
  const itemIntents = contract.components.items.chip?.dimensions?.intent;
  if (!validChipChoices(intent, chipIntents))
    issues.push(
      problem(
        `${prefix}.dimensions.intent`,
        'Chips.Root and Chips.Item intent must be brand or neutral.',
      ),
    );
  else if (
    prefix === 'components.items.chips' &&
    !validChipChoices(intent, Array.isArray(itemIntents) ? itemIntents : [])
  )
    issues.push(
      problem(`${prefix}.dimensions.intent`, 'Chips.Root intent must be supported by Chips.Item.'),
    );
  if (name === 'chips' && !validChipChoices(layout, chipLayouts))
    issues.push(
      problem(`${prefix}.dimensions.layout`, 'Chips.Root layout must be wrap or single-row.'),
    );
  return issues;
}
export const collectComponentRuleIssues = (
  contract: TokenContractV1,
): TokenContractValidationIssue[] => {
  const issues: TokenContractValidationIssue[] = [];
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of Object.entries(contract.components[section] ?? {})) {
      const prefix = `components.${section}.${name}`;
      issues.push(...validateSize(component, prefix));
      if (component.dimensions === undefined) continue;
      if (!isRecord(component.dimensions)) {
        issues.push(
          problem(`${prefix}.dimensions`, 'Dimensions must be an object of declared axes'),
        );
        continue;
      }
      issues.push(...validateDimensions(component, prefix, contract));
      issues.push(...validateChips(component, prefix, name, contract));
      for (const [theme, recipe] of Object.entries(component.theme ?? {})) {
        for (const selector of Object.keys(recipe.variants ?? {}))
          issues.push(
            ...validateSelector(
              selector,
              false,
              component,
              contract,
              `${prefix}.theme.${theme}.variants.${selector}`,
            ),
          );
      }
      for (const selector of Object.keys(component.states ?? {}))
        issues.push(
          ...validateSelector(selector, true, component, contract, `${prefix}.states.${selector}`),
        );
      issues.push(...collectAmbiguousRules(collectComponentRules(component, prefix)));
    }
  }
  return issues;
};
