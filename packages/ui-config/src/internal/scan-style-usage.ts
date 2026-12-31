import type { Node } from '@babel/types';
import type { UiRuntimeConfig } from '../types';

// Mirror @sambl/ui's styleCategory without pulling the React runtime into the compiler.
// A short name like "400" can refer to a different variable in each category.
const categories: [RegExp, string][] = [
  [
    /^(margin|padding|scrollMargin|scrollPadding|inset)|^(gap|rowGap|columnGap|top|right|bottom|left)$/,
    'spacing',
  ],
  [
    /^((min|max)(BoxSize|Width|Height|BlockSize|InlineSize)|width|height|boxSize|blockSize|inlineSize|flexBasis)$/,
    'sizes',
  ],
  [/Color$|^(color|fill|stroke|background)$/, 'colors'],
  [/Radius$/, 'radii'],
  [/^(border|outline).*Width$|^strokeWidth$/, 'borderWidths'],
  [/^fontFamily$/, 'fonts'],
  [/^fontSize$/, 'fontSizes'],
  [/^fontWeight$/, 'fontWeights'],
  [/^lineHeight$/, 'lineHeights'],
  [/^letterSpacing$/, 'letterSpacings'],
  [/^(boxShadow|textShadow)$/, 'shadows'],
  [/^opacity$/, 'opacity'],
  [/(Duration|Delay)$/, 'durations'],
];

function visitValues(node: Node, visit: (value: string) => void): void {
  switch (node.type) {
    case 'StringLiteral':
      visit(node.value);
      break;
    case 'TemplateLiteral':
      if (!node.expressions.length) visit(node.quasis[0]?.value.cooked ?? '');
      break;
    case 'JSXExpressionContainer':
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
      visitValues(node.expression, visit);
      break;
    case 'ConditionalExpression':
      visitValues(node.consequent, visit);
      visitValues(node.alternate, visit);
      break;
    case 'LogicalExpression':
      if (node.operator !== '&&') visitValues(node.left, visit);
      visitValues(node.right, visit);
      break;
    case 'ObjectExpression':
      // Responsive values have condition names as keys. Only the values are tokens.
      for (const item of node.properties) {
        if (item.type === 'ObjectProperty') visitValues(item.value, visit);
      }
      break;
  }
}

export function createStyleVariableTokens(config: UiRuntimeConfig): Map<string, string> {
  const variables = new Map<string, string>();
  for (const [category, tokens] of Object.entries(config.styleTokens)) {
    for (const [key, value] of Object.entries(tokens)) {
      const name = /^var\((--.+)\)$/.exec(value)?.[1];
      if (name && !variables.has(name)) variables.set(name, `${category}:${key}`);
    }
  }
  return variables;
}

export function createStyleUsageCollector(
  config: UiRuntimeConfig,
  variables = createStyleVariableTokens(config),
) {
  const tokens = new Set<string>();
  const presets = new Set<string>();

  function property(name: string, value: Node) {
    if (name === 'preset') {
      visitValues(value, (key) => {
        if (Object.hasOwn(config.typography, key)) presets.add(key);
      });
      return;
    }
    const category = categories.find(([pattern]) => pattern.test(name))?.[1];
    if (!category || !config.styleTokens[category]) return;
    visitValues(value, (literal) => {
      const key = literal.replace(/^\{(.+)\}$/, '$1');
      if (Object.hasOwn(config.styleTokens[category], key)) tokens.add(`${category}:${key}`);
    });
  }

  // Inline CSS may reference variables directly, including in shorthands and calc().
  function cssVariables(text: string | null | undefined) {
    if (!text?.includes('var(')) return;
    for (const match of text.matchAll(/var\(\s*(--[^\s,)]+)/g)) {
      const token = variables.get(match[1]);
      if (token) tokens.add(token);
    }
  }

  function collect(node: Node) {
    if (node.type === 'JSXAttribute' && node.name.type === 'JSXIdentifier' && node.value)
      property(node.name.name, node.value);
    if (node.type === 'ObjectProperty') {
      if (node.key.type === 'Identifier' && !node.computed) property(node.key.name, node.value);
      if (node.key.type === 'StringLiteral') property(node.key.value, node.value);
    }
    if (node.type === 'StringLiteral') cssVariables(node.value);
    if (node.type === 'TemplateElement') cssVariables(node.value.cooked);
  }
  return { collect, tokens, presets };
}
