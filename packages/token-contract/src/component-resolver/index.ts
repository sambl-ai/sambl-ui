import type {
  TokenComponentSelection,
  TokenContractV1,
  TokenContractValidationIssue,
  TokenLayerStylesByLayer,
} from '../contracts';
import {
  type ComponentDefinition,
  type ComponentRule,
  type ComponentRuleAssignment,
  collectComponentRuleAssignments,
  collectComponentRules,
} from '../internal/component-rules';
import { collectComponentLayerIssues } from '../validation/component-layers';
import { collectComponentRuleIssues } from '../validation/component-rules';
import { resolveComposedLayers } from './composition';

export type { TokenComponentResolution, TokenComponentResolver } from './types';

import type { ComponentSection, TokenComponentResolution, TokenComponentResolver } from './types';

type IndexedComponent = {
  component: ComponentDefinition;
  rules: ComponentRule[];
  prefix: string;
  sizeDefaults: ComponentRuleAssignment[];
  sizes: ReadonlyMap<string, ComponentRuleAssignment[]>;
};

const inputIssues = (
  contract: TokenContractV1,
  { component, prefix }: IndexedComponent,
  selection: TokenComponentSelection,
): TokenContractValidationIssue[] => {
  const issues: TokenContractValidationIssue[] = [];
  const invalid = (path: string, message: string) =>
    issues.push({ code: 'SCHEMA_INVALID', path, message, severity: 'error' });
  for (const [group, value] of Object.entries(selection.dimensions ?? {})) {
    if (component.dimensions !== undefined && !component.dimensions[group]?.includes(value))
      invalid(`${prefix}.dimensions.${group}`, `Unknown dimension selection ${group}=${value}`);
  }
  for (const [group, value] of Object.entries(selection.states ?? {})) {
    if (!Object.hasOwn(contract.components.stateSchema?.groups[group]?.values ?? {}, value))
      invalid(`${prefix}.states.${group}`, `Unknown state selection ${group}=${value}`);
  }
  const theme = selection.theme ?? 'default';
  if (selection.theme && !component.theme?.[theme])
    invalid(`${prefix}.theme`, `Unknown component theme ${theme}`);
  if (selection.size && !component.size?.[selection.size])
    invalid(`${prefix}.size`, `Unknown component size ${selection.size}`);
  return issues;
};

const matches = (
  rule: ComponentRule,
  selection: TokenComponentSelection,
  theme: string,
): boolean => {
  if (rule.theme !== null && rule.theme !== theme) return false;
  for (const [group, value] of rule.conditions) {
    if (selection.dimensions?.[group] !== value && selection.states?.[group] !== value)
      return false;
  }
  return true;
};

const mergeAssignments = (
  layers: TokenLayerStylesByLayer,
  assignments: readonly ComponentRuleAssignment[],
): void => {
  for (const assignment of assignments) {
    layers[assignment.layer] ??= {};
    layers[assignment.layer][assignment.property] = assignment.token;
  }
};

const selectedTheme = (
  component: ComponentDefinition,
  selection: TokenComponentSelection,
): string =>
  selection.theme ??
  (component.theme?.default
    ? 'default'
    : (Object.keys(component.theme ?? {}).sort()[0] ?? 'default'));

/** Build once for an immutable contract revision, then resolve only the selected component rules. */
export const createComponentTokenResolver = (contract: TokenContractV1): TokenComponentResolver => {
  const index = new Map<string, IndexedComponent>();
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of Object.entries(contract.components[section] ?? {})) {
      const prefix = `components.${section}.${name}`;
      index.set(`${section}:${name}`, {
        component,
        prefix,
        rules: collectComponentRules(component, prefix),
        sizeDefaults: collectComponentRuleAssignments(component.size.base ?? component.size),
        sizes: new Map(
          Object.entries(component.size).map(([size, value]) => [
            size,
            collectComponentRuleAssignments(value),
          ]),
        ),
      });
    }
  }
  const validation = [
    ...collectComponentRuleIssues(contract),
    ...collectComponentLayerIssues(contract),
  ];
  const resolve = (
    name: string,
    selection: TokenComponentSelection,
    section: ComponentSection,
    ancestors: ReadonlySet<string>,
  ): TokenComponentResolution => {
    const key = `${section}:${name}`;
    if (ancestors.has(key))
      return {
        layers: {},
        matchedRulePaths: [],
        issues: [
          {
            code: 'CYCLE_DETECTED',
            path: `components.${section}.${name}.layers`,
            message: `Component composition cycle through ${name}`,
            severity: 'error',
          },
        ],
      };
    const entry = index.get(`${section}:${name}`);
    if (!entry)
      return {
        layers: {},
        matchedRulePaths: [],
        issues: [
          {
            code: 'SCHEMA_INVALID',
            path: `components.${section}.${name}`,
            message: `Unknown component ${name}`,
            severity: 'error',
          },
        ],
      };
    const issues = [
      ...validation.filter((issue) => issue.path.startsWith(`${entry.prefix}.`)),
      ...inputIssues(contract, entry, selection),
    ];
    if (issues.length) return { layers: {}, matchedRulePaths: [], issues };
    const composed = resolveComposedLayers(
      contract,
      entry.component,
      selection,
      new Set(ancestors).add(key),
      resolve,
    );
    const { layers, matchedRulePaths } = composed;
    issues.push(...composed.issues);
    if (issues.length) return { layers: {}, matchedRulePaths: [], issues };
    mergeAssignments(layers, entry.sizeDefaults);
    if (entry.sizeDefaults.length)
      matchedRulePaths.push(
        entry.component.size.base ? `${entry.prefix}.size.base` : `${entry.prefix}.size`,
      );
    const theme = selectedTheme(entry.component, selection);
    if (selection.size) {
      mergeAssignments(layers, entry.sizes.get(selection.size) ?? []);
      matchedRulePaths.push(`${entry.prefix}.size.${selection.size}`);
    }
    for (const rule of entry.rules) {
      if (!matches(rule, selection, theme)) continue;
      mergeAssignments(layers, rule.assignments);
      matchedRulePaths.push(rule.path);
    }
    return { layers, issues, matchedRulePaths };
  };
  return (name, selection = {}, section = 'items') => resolve(name, selection, section, new Set());
};

export const resolveComponentTokenStyles = (
  contract: TokenContractV1,
  componentName: string,
  selection: TokenComponentSelection = {},
  section: ComponentSection = 'items',
): TokenComponentResolution =>
  createComponentTokenResolver(contract)(componentName, selection, section);
