import type { Node } from '@babel/types';
import type { UiRecipeSite } from '../types';

export type RecipeProps = UiRecipeSite['props'];
export type RecipeValues = RecipeProps[string];

type Value = { values: RecipeValues; responsive: boolean };
const absent: Value = { values: [null], responsive: false };
const unknown: Value = { values: null, responsive: true };

export function union(left: RecipeValues, right: RecipeValues): RecipeValues {
  if (left === null || right === null) return null;
  return [...new Set([...left, ...right])];
}

export function propertyName(node: Node, computed: boolean): string | undefined {
  if (node.type === 'Identifier' && !computed) return node.name;
  if (node.type === 'StringLiteral') return node.value;
  return undefined;
}

export function unwrapRecipeNode(node: Node): Node {
  if (
    node.type === 'TSAsExpression' ||
    node.type === 'TSSatisfiesExpression' ||
    node.type === 'TSNonNullExpression' ||
    node.type === 'TSTypeAssertion' ||
    node.type === 'ParenthesizedExpression'
  )
    return unwrapRecipeNode(node.expression);
  return node;
}

function objectValues(
  node: Extract<Node, { type: 'ObjectExpression' }>,
  conditions: Set<string>,
): Value {
  let values: RecipeValues = [];
  let hasBase = false;
  for (const item of node.properties) {
    if (item.type !== 'ObjectProperty') return unknown;
    const key = propertyName(item.key, item.computed);
    if (!key || (key !== 'base' && !conditions.has(key))) return unknown;
    if (key === 'base') hasBase = true;
    const itemValue = recipeValue(item.value, conditions);
    values = union(values, itemValue.values);
    if (values === null) return unknown;
  }
  if (!hasBase) values = union(values, absent.values);
  return { values, responsive: true };
}

/** A null value means the recipe receives its default, while a null set means an unknown value. */
export function recipeValue(raw: Node, conditions: Set<string>): Value {
  const node = unwrapRecipeNode(raw);
  if (node.type === 'StringLiteral') return { values: [node.value], responsive: false };
  if (node.type === 'TemplateLiteral' && !node.expressions.length)
    return { values: [node.quasis[0]?.value.cooked ?? ''], responsive: false };
  if (node.type === 'Identifier' && node.name === 'undefined') return absent;
  if (node.type === 'NullLiteral' || node.type === 'BooleanLiteral') return absent;
  if (node.type === 'ConditionalExpression') {
    const left = recipeValue(node.consequent, conditions);
    const right = recipeValue(node.alternate, conditions);
    return {
      values: union(left.values, right.values),
      responsive: left.responsive || right.responsive,
    };
  }
  if (node.type === 'LogicalExpression' && node.operator === '&&') {
    const right = recipeValue(node.right, conditions);
    return { values: union(absent.values, right.values), responsive: right.responsive };
  }
  if (node.type === 'ObjectExpression') return objectValues(node, conditions);
  return unknown;
}

export type Attributes = Map<string, Node | undefined>;

// Normalize JSX and createElement before resolving axes. A literal spread can supply
// a breakpoint group even if its corresponding base prop is outside that spread.
export function objectAttributes(node: Node): Attributes | undefined {
  const raw = unwrapRecipeNode(node);
  if (raw.type !== 'ObjectExpression') return;
  const result: Attributes = new Map();
  for (const item of raw.properties) {
    if (item.type === 'SpreadElement') {
      const attributes = objectAttributes(item.argument);
      if (!attributes) return;
      for (const [key, value] of attributes) result.set(key, value);
    } else if (item.type === 'ObjectProperty') {
      const key = propertyName(item.key, item.computed);
      if (!key) return;
      result.set(key, item.value);
    } else return;
  }
  return result;
}

export function jsxAttributes(attributes: readonly Node[]): Attributes | undefined {
  const result: Attributes = new Map();
  for (const item of attributes) {
    if (item.type === 'JSXSpreadAttribute') {
      const spread = objectAttributes(item.argument);
      if (!spread) return;
      for (const [key, value] of spread) result.set(key, value);
    } else if (item.type === 'JSXAttribute' && item.name.type === 'JSXIdentifier') {
      const value = item.value;
      result.set(
        item.name.name,
        value?.type === 'JSXExpressionContainer' ? value.expression : (value ?? undefined),
      );
    }
  }
  return result;
}
