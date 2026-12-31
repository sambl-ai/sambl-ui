import { type Node, VISITOR_KEYS } from '@babel/types';
import type { UiRecipeSite as RecipeSite, UiRuntimeConfig } from '../types';
import { recipeBranches } from './scan-recipe-branches';
import {
  type Attributes,
  jsxAttributes,
  objectAttributes,
  propertyName,
  unwrapRecipeNode,
} from './scan-recipe-values';
import { isComponent, scanUiImports } from './scan-ui-imports';

type Member = { local: string; part: string; reference: Node };
type UiImports = ReturnType<typeof scanUiImports>;

function walk(
  node: Node,
  visit: (node: Node, parent?: Node) => boolean | undefined,
  parent?: Node,
): void {
  if (visit(node, parent) === false) return;
  const fields = node as unknown as Record<string, unknown>;
  for (const key of VISITOR_KEYS[node.type] ?? []) {
    const value = fields[key];
    if (Array.isArray(value)) {
      for (const child of value)
        if (child && typeof child.type === 'string') walk(child as Node, visit, node);
    } else if (value && typeof value === 'object' && 'type' in value)
      walk(value as Node, visit, node);
  }
}

function importName(part: Extract<Node, { type: 'ImportSpecifier' }>): string {
  return part.imported.type === 'StringLiteral' ? part.imported.value : part.imported.name;
}

function collectReactImport(
  node: Extract<Node, { type: 'ImportDeclaration' }>,
  factories: Set<string>,
  namespaces: Set<string>,
) {
  if (node.source.value !== 'react' && node.source.value !== 'react/jsx-runtime') return;
  for (const part of node.specifiers) {
    if (part.type === 'ImportSpecifier') {
      if (['createElement', 'jsx', 'jsxs'].includes(importName(part)))
        factories.add(part.local.name);
    } else if (node.source.value === 'react') namespaces.add(part.local.name);
  }
}

function reactImports(ast: Node) {
  const factories = new Set<string>();
  const namespaces = new Set<string>();
  if (ast.type === 'File')
    for (const node of ast.program.body) {
      if (node.type === 'ImportDeclaration' && node.importKind !== 'type')
        collectReactImport(node, factories, namespaces);
    }
  return { factories, namespaces };
}

function jsxMember(node: Node): Member | undefined {
  if (node.type === 'JSXIdentifier') return { local: node.name, part: '', reference: node };
  if (node.type !== 'JSXMemberExpression') return;
  const object = jsxMember(node.object);
  return (
    object && {
      ...object,
      part: [object.part, node.property.name].filter(Boolean).join('.'),
    }
  );
}

function member(raw: Node): Member | undefined {
  const node = unwrapRecipeNode(raw);
  if (node.type === 'Identifier') return { local: node.name, part: '', reference: node };
  if (node.type !== 'MemberExpression') return;
  const object = member(node.object);
  const key = propertyName(node.property, node.computed);
  if (!object || !key) return;
  return { ...object, part: [object.part, key].filter(Boolean).join('.') };
}

function isFactory(
  node: Extract<Node, { type: 'CallExpression' }>,
  factories: Set<string>,
  namespaces: Set<string>,
) {
  if (node.callee.type === 'Identifier') return factories.has(node.callee.name);
  return (
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.object.type === 'Identifier' &&
    namespaces.has(node.callee.object.name) &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'createElement'
  );
}

function owner(imports: UiImports, root: Member | undefined) {
  if (!root) return;
  if (imports.namespaces.has(root.local)) {
    const [component, ...parts] = root.part.split('.');
    if (isComponent(component)) return { component, part: parts.join('.') };
    return;
  }
  const component = imports.named.get(root.local);
  if (component) return { component, part: root.part };
}

function isTypeNode(node: Node) {
  return (
    node.type.startsWith('TS') &&
    node.type !== 'TSAsExpression' &&
    node.type !== 'TSSatisfiesExpression' &&
    node.type !== 'TSNonNullExpression' &&
    node.type !== 'TSTypeAssertion'
  );
}

function collectEscape(node: Node, parent: Node | undefined, imports: UiImports) {
  if (node.type !== 'Identifier' || imports.consumed.has(node)) return;
  if (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) return;
  if (
    parent?.type === 'ObjectProperty' &&
    parent.key === node &&
    !parent.computed &&
    !parent.shorthand
  )
    return;
  const component = imports.named.get(node.name);
  if (component) imports.escaped.add(component);
  if (!imports.namespaces.has(node.name)) return;
  const key =
    parent?.type === 'MemberExpression' && parent.object === node
      ? propertyName(parent.property, parent.computed)
      : undefined;
  if (!key) imports.escaped.add('*');
  else if (isComponent(key)) imports.escaped.add(key);
}

/** Literal JSX sites, React factories and escapes of @sambl/ui bindings. */
export function scanRecipeSites(file: string, ast: Node, config: UiRuntimeConfig): RecipeSite[] {
  const imports = scanUiImports(file, ast);
  if (!imports.named.size && !imports.namespaces.size && !imports.escaped.size) return [];
  const { factories, namespaces } = reactImports(ast);
  const axes = new Set(
    Object.values(config.recipeDefinitions).flatMap(({ variantKeys }) => variantKeys),
  );
  const { conditions } = config;
  const sites: RecipeSite[] = [];
  const record = (target: Member | undefined, attributes: Attributes | undefined) => {
    const root = owner(imports, target);
    if (!target || !root) return;
    for (const { props, responsive } of recipeBranches(attributes, axes, conditions))
      sites.push({ ...root, props, ...(responsive ? { responsive: true } : {}) });
    imports.consumed.add(target.reference);
  };
  walk(ast, (node, parent) => {
    if (
      node.type === 'ImportDeclaration' ||
      (node.type === 'ExportNamedDeclaration' && node.source) ||
      isTypeNode(node)
    )
      return false;
    // Existence guards such as MDX's if (!Button.Root) do not render a dynamic variant.
    if (node.type === 'UnaryExpression' && node.operator === '!') {
      const reference = member(node.argument);
      if (reference) imports.consumed.add(reference.reference);
    }
    collectEscape(node, parent, imports);
    if (node.type === 'JSXOpeningElement') {
      record(jsxMember(node.name), jsxAttributes(node.attributes));
      return;
    }
    if (node.type !== 'CallExpression' || !isFactory(node, factories, namespaces)) return;
    const [element, raw] = node.arguments;
    if (element)
      record(
        member(element),
        !raw || raw.type === 'NullLiteral' ? new Map<string, Node>() : objectAttributes(raw),
      );
  });
  for (const component of imports.named.values())
    if (!sites.some((site) => site.component === component)) imports.escaped.add(component);
  for (const component of imports.escaped) sites.push({ component, part: '*', props: {} });
  return sites;
}
