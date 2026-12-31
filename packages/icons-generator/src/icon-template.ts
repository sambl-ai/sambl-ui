import * as t from '@babel/types';
import type { Config } from '@svgr/core';

const attributeName = (node: t.JSXAttribute): string =>
  t.isJSXIdentifier(node.name)
    ? node.name.name
    : `${node.name.namespace.name}:${node.name.name.name}`;

const instanceValue = (value: string): t.JSXExpressionContainer =>
  t.jsxExpressionContainer(
    t.binaryExpression('+', t.identifier('iconId'), t.stringLiteral(`-${value}`)),
  );

const rewriteReference = (value: string, ids: Set<string>): t.Expression | undefined => {
  const pattern = /#([\w:.-]+)/g;
  const pieces: t.Expression[] = [];
  let last = 0;
  for (const match of value.matchAll(pattern)) {
    if (!ids.has(match[1] ?? '')) continue;
    const index = match.index;
    pieces.push(t.stringLiteral(`${value.slice(last, index)}#`), t.identifier('iconId'));
    pieces.push(t.stringLiteral(`-${match[1]}`));
    last = index + match[0].length;
  }
  if (!pieces.length) return undefined;
  pieces.push(t.stringLiteral(value.slice(last)));
  return pieces.reduce((left, right) => t.binaryExpression('+', left, right));
};

const namespaceIds = (jsx: t.JSXElement): boolean => {
  const ids = new Set<string>();
  t.traverseFast(jsx, (node) => {
    if (t.isJSXAttribute(node) && attributeName(node) === 'id' && t.isStringLiteral(node.value)) {
      if (ids.has(node.value.value)) throw new Error(`Duplicate SVG id: ${node.value.value}`);
      if (!/^[\w:.-]+$/.test(node.value.value))
        throw new Error('SVG IDs must be simple identifiers');
      ids.add(node.value.value);
    }
  });
  t.traverseFast(jsx, (node) => {
    if (!t.isJSXAttribute(node) || !t.isStringLiteral(node.value)) return;
    if (attributeName(node) === 'id') node.value = instanceValue(node.value.value);
    else {
      const name = attributeName(node);
      if (!['href', 'xlinkHref', 'xlink:href'].includes(name) && !node.value.value.includes('url('))
        return;
      const expression = rewriteReference(node.value.value, ids);
      if (expression) node.value = t.jsxExpressionContainer(expression);
    }
  });
  return ids.size > 0;
};

export const iconTemplate: NonNullable<Config['template']> = ({ componentName, jsx }, { tpl }) => {
  jsx.openingElement.attributes = jsx.openingElement.attributes.filter(
    (attribute) =>
      !t.isJSXAttribute(attribute) || !['width', 'height'].includes(attributeName(attribute)),
  );
  jsx.openingElement.attributes.push(t.jsxSpreadAttribute(t.identifier('props')));
  jsx.openingElement.name = t.jsxIdentifier('Icon');
  if (jsx.closingElement) jsx.closingElement.name = t.jsxIdentifier('Icon');
  const withIds = namespaceIds(jsx);
  return withIds
    ? tpl`
        import { Icon, type IconProps } from '@sambl/ui';
        import { useId } from 'react';
        export const ${componentName} = (props: IconProps) => {
          const iconId = useId();
          return ${jsx};
        };
      `
    : tpl`
        import { Icon, type IconProps } from '@sambl/ui';
        export const ${componentName} = (props: IconProps) => ${jsx};
      `;
};
