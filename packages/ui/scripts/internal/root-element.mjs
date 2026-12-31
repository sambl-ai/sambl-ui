import * as ts from 'typescript/ast';
import { propertyName } from './root-props.mjs';

function factoryElement(expression, flat = false) {
  if (!expression || !ts.isCallExpression(expression) || !ts.isIdentifier(expression.expression))
    return null;
  const name = expression.expression.text;
  if (name !== 'createRoot' && !(flat && name === 'createSamblElement')) return null;
  const element = expression.arguments[name === 'createRoot' ? 1 : 0];
  return element && ts.isStringLiteral(element) ? element.text : null;
}

export function flatRootElement(source, expression) {
  return factoryElement(expression, true) ?? wrappedElement(source, true);
}

export function intrinsicRootElement(source, expression) {
  if (!ts.isObjectLiteralExpression(expression)) return null;
  const root = expression.properties.find(
    (property) =>
      (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) &&
      propertyName(ts, property.name) === 'Root',
  );
  if (!root) return null;
  if (ts.isPropertyAssignment(root)) {
    const direct = factoryElement(root.initializer);
    if (direct) return direct;
  }
  return wrappedElement(source);
}

function wrappedElement(source, flat = false) {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      const element = factoryElement(declaration.initializer, flat);
      if (element) return element;
    }
  }
  return null;
}
