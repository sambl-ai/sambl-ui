import { type Node, traverseFast } from '@babel/types';
import { propertyName, unwrapRecipeNode } from './scan-recipe-values';

const uiModule = /^@sambl\/ui(?:\/|$)/;

export const isComponent = (name: string) => /^[A-Z]/.test(name) && name !== 'SamblProvider';

type Bindings = {
  named: Map<string, string>;
  namespaces: Set<string>;
  consumed: Set<Node>;
  escaped: Set<string>;
};

function namedImport(bindings: Bindings, name: string, local: string) {
  if (!isComponent(name)) return;
  const previous = bindings.named.get(local);
  // Two dynamic imports in different scopes can bind different components to the same name.
  if (previous && previous !== name) {
    bindings.escaped.add(previous);
    bindings.escaped.add(name);
  }
  bindings.named.set(local, name);
}

function unsupportedDefault(file: string, node: Node): never {
  throw new Error(
    `Unsupported default import of @sambl/ui at ${file}:${node.loc?.start.line ?? 1}. Use named imports or specify --components without --scan.`,
  );
}

function staticImports(file: string, node: Node, bindings: Bindings) {
  if (
    node.type === 'ImportDeclaration' &&
    node.importKind !== 'type' &&
    uiModule.test(node.source.value)
  ) {
    for (const part of node.specifiers) {
      if (part.type === 'ImportNamespaceSpecifier') bindings.namespaces.add(part.local.name);
      else if (part.type === 'ImportDefaultSpecifier') unsupportedDefault(file, part);
      else if (part.importKind !== 'type') {
        const name =
          part.imported.type === 'StringLiteral' ? part.imported.value : part.imported.name;
        if (name === 'default') unsupportedDefault(file, part);
        namedImport(bindings, name, part.local.name);
      }
    }
  }
  if (
    node.type === 'TSImportEqualsDeclaration' &&
    node.importKind !== 'type' &&
    node.moduleReference.type === 'TSExternalModuleReference' &&
    uiModule.test(node.moduleReference.expression.value)
  ) {
    bindings.namespaces.add(node.id.name);
    if (node.isExport) bindings.escaped.add('*');
  }
}

function reexports(file: string, node: Node, bindings: Bindings) {
  if (
    (node.type !== 'ExportNamedDeclaration' && node.type !== 'ExportAllDeclaration') ||
    !node.source ||
    !uiModule.test(node.source.value) ||
    node.exportKind === 'type'
  )
    return;
  if (node.type === 'ExportAllDeclaration') {
    bindings.escaped.add('*');
    return;
  }
  for (const part of node.specifiers) {
    if (part.type !== 'ExportSpecifier') bindings.escaped.add('*');
    else if (part.exportKind !== 'type') {
      if (part.local.name === 'default') unsupportedDefault(file, part);
      if (isComponent(part.local.name)) bindings.escaped.add(part.local.name);
    }
  }
}

function moduleName(node: Node | undefined): string {
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral') return node.quasis[0]?.value.cooked ?? '';
  if (node?.type === 'BinaryExpression' && node.operator === '+')
    return moduleName(node.left) + moduleName(node.right);
  if (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression')
    return moduleName(node.expression);
  return '';
}

function isUiLoad(node: Node) {
  if (node.type === 'ImportExpression') return uiModule.test(moduleName(node.source));
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'require' &&
    uiModule.test(moduleName(node.arguments[0]))
  );
}

function bindNamespace(bindings: Bindings, id: Node, exported: boolean) {
  const { namespaces, consumed, escaped } = bindings;
  if (id.type === 'Identifier') {
    if (exported) escaped.add('*');
    namespaces.add(id.name);
    consumed.add(id);
    return;
  }
  if (id.type !== 'ObjectPattern') {
    escaped.add('*');
    return;
  }
  for (const property of id.properties) {
    if (property.type !== 'ObjectProperty') {
      escaped.add('*');
      continue;
    }
    const name = propertyName(property.key, property.computed);
    if (!name || property.value.type !== 'Identifier') {
      escaped.add(name && isComponent(name) ? name : '*');
      continue;
    }
    if (exported && isComponent(name)) escaped.add(name);
    namedImport(bindings, name, property.value.name);
    consumed.add(property.key);
    consumed.add(property.value);
  }
}

function dynamicBindings(node: Node, bindings: Bindings, exported: Set<Node>) {
  if (node.type === 'ExportNamedDeclaration' && node.declaration?.type === 'VariableDeclaration')
    for (const declaration of node.declaration.declarations) exported.add(declaration);
  if (node.type !== 'VariableDeclarator' || !node.init) return;
  const init = unwrapRecipeNode(node.init);
  const object = init.type === 'MemberExpression' ? unwrapRecipeNode(init.object) : init;
  const value = object.type === 'AwaitExpression' ? unwrapRecipeNode(object.argument) : object;
  if (value.type === 'ImportExpression' && object.type !== 'AwaitExpression') return;
  if (!isUiLoad(value) && !(value.type === 'Identifier' && bindings.namespaces.has(value.name)))
    return;
  bindings.consumed.add(value);
  if (init.type !== 'MemberExpression') {
    bindNamespace(bindings, node.id, exported.has(node));
    return;
  }
  const name = propertyName(init.property, init.computed);
  if (!name || node.id.type !== 'Identifier') {
    bindings.escaped.add(name && isComponent(name) ? name : '*');
    return;
  }
  if (exported.has(node) && isComponent(name)) bindings.escaped.add(name);
  namedImport(bindings, name, node.id.name);
  bindings.consumed.add(node.id);
}

/** Track bindings without evaluating application code. Unknown namespace escapes retain every recipe. */
export function scanUiImports(file: string, ast: Node): Bindings {
  const bindings: Bindings = {
    named: new Map(),
    namespaces: new Set(),
    consumed: new Set(),
    escaped: new Set(),
  };
  if (ast.type !== 'File') return bindings;
  for (const node of ast.program.body) {
    staticImports(file, node, bindings);
    reexports(file, node, bindings);
  }
  const exported = new Set<Node>();
  traverseFast(ast, (node) => {
    dynamicBindings(node, bindings, exported);
    if (!bindings.consumed.has(node) && isUiLoad(node)) bindings.escaped.add('*');
  });
  return bindings;
}
