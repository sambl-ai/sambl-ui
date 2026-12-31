import type { Node } from '@babel/types';
import type { StyleConditions, UiRecipeSite } from '../types';
import {
  type Attributes,
  objectAttributes,
  type RecipeProps,
  type RecipeValues,
  recipeValue,
  union,
  unwrapRecipeNode,
} from './scan-recipe-values';

type Branch = Pick<UiRecipeSite, 'props' | 'responsive'>;
type Groups = Map<string, RecipeProps>;
const defaults: RecipeValues = [null];

function inherit(value: RecipeValues, fallback: RecipeValues): RecipeValues {
  if (value === null || !value.includes(null)) return value;
  return union(
    value.filter((item) => item !== null),
    fallback,
  );
}

function addGroup(groups: Groups, condition: string, axis: string, values: RecipeValues) {
  const group = groups.get(condition) ?? {};
  group[axis] = Object.hasOwn(group, axis) ? inherit(values, group[axis]) : values;
  groups.set(condition, group);
}

// For monotonic media queries each interval overrides the previous one. Mixed or
// scoped conditions use the conservative union to cover all possible intersections.
function conditionOrder(groups: Groups, conditions: StyleConditions): string[] | undefined {
  if (groups.size <= 1) return [...groups.keys()];
  const widths = new Map<number, string>();
  let kind: string | undefined;
  for (const condition of groups.keys()) {
    const entries = conditions[condition];
    if (entries?.length !== 1 || entries[0]?.selector) return;
    const match = /^@media\s*\((min|max)-width:\s*([\d.]+)(px|rem|em)\)$/.exec(entries[0].query);
    if (!match) return;
    const direction = match[1] + match[3];
    const width = Number(match[2]) * (match[1] === 'max' ? -1 : 1);
    if ((kind && kind !== direction) || widths.has(width)) return;
    kind = direction;
    widths.set(width, condition);
  }
  return [...widths].sort(([a], [b]) => a - b).map(([, name]) => name);
}

function selections(base: RecipeProps, groups: Groups, conditions: StyleConditions): Branch[] {
  const props = { ...base };
  const order = conditionOrder(groups, conditions);
  if (!order) {
    for (const values of groups.values()) {
      for (const [key, options] of Object.entries(values)) props[key] = union(props[key], options);
    }
    return [{ props, responsive: true }];
  }
  const branches = [{ props: base, responsive: true }];
  for (const condition of order) {
    for (const [key, value] of Object.entries(groups.get(condition) ?? {}))
      props[key] = inherit(value, props[key]);
    branches.push({ props: { ...props }, responsive: true });
  }
  return branches;
}

function readGroups(attrs: Attributes, axes: Set<string>, names: Set<string>, groups: Groups) {
  // Grouped props take precedence over values on an axis for the same condition.
  for (const [condition, raw] of attrs) {
    if (!names.has(condition) || !raw) continue;
    const entries = objectAttributes(raw);
    if (!entries) return false;
    for (const [axis, value] of entries) {
      if (!axes.has(axis) || !value) continue;
      addGroup(groups, condition, axis, recipeValue(value, names).values);
    }
  }
  return true;
}

function readAxis(node: Node, axis: string, names: Set<string>, groups: Groups) {
  const raw = unwrapRecipeNode(node);
  const entries = raw.type === 'ObjectExpression' && objectAttributes(raw);
  if (!entries || [...entries.keys()].some((key) => key !== 'base' && !names.has(key)))
    return recipeValue(node, names);
  const base = entries.get('base');
  for (const [condition, item] of entries) {
    if (condition === 'base' || !item) continue;
    addGroup(groups, condition, axis, recipeValue(item, names).values);
  }
  return base ? recipeValue(base, names) : { values: defaults, responsive: false };
}

/** Preserve the combination of options that actually occurs at each site and breakpoint. */
export function recipeBranches(
  attrs: Attributes | undefined,
  axes: Set<string>,
  conditions: StyleConditions,
): Branch[] {
  const unknown = () => [
    { props: Object.fromEntries([...axes].map((axis) => [axis, null])), responsive: true },
  ];
  if (!attrs) return unknown();
  const base: RecipeProps = {};
  const groups: Groups = new Map();
  const names = new Set(Object.keys(conditions));
  let responsive = false;
  for (const [axis, node] of attrs) {
    if (!axes.has(axis) || !node) continue;
    const value = readAxis(node, axis, names, groups);
    base[axis] = value.values;
    responsive ||= value.responsive;
  }
  if (!readGroups(attrs, axes, names, groups)) return unknown();
  if (!groups.size) return [{ props: base, responsive }];
  for (const group of groups.values())
    for (const key of Object.keys(group)) if (!Object.hasOwn(base, key)) base[key] = defaults;
  return selections(base, groups, conditions);
}
