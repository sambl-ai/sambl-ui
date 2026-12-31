import { type Node, traverseFast } from '@babel/types';

function literal(node: Node | null | undefined) {
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral' && !node.expressions.length)
    return node.quasis[0]?.value.cooked;
}

function moduleSource(node: Node) {
  switch (node.type) {
    case 'ImportDeclaration':
      if (
        node.importKind !== 'type' &&
        (!node.specifiers.length ||
          node.specifiers.some(
            (part) => part.type !== 'ImportSpecifier' || part.importKind !== 'type',
          ))
      )
        return node.source.value;
      break;
    case 'ExportNamedDeclaration':
      if (
        node.exportKind !== 'type' &&
        (!node.specifiers.length ||
          node.specifiers.some(
            (part) => part.type !== 'ExportSpecifier' || part.exportKind !== 'type',
          ))
      )
        return node.source?.value;
      break;
    case 'ExportAllDeclaration':
      if (node.exportKind !== 'type') return node.source.value;
      break;
    case 'ImportExpression':
      return literal(node.source);
    case 'CallExpression':
      if (node.callee.type === 'Identifier' && node.callee.name === 'require')
        return literal(node.arguments[0]);
  }
}

function globPatterns(node: Node) {
  if (
    node.type === 'ImportExpression' &&
    node.source.type === 'TemplateLiteral' &&
    node.source.expressions.length
  ) {
    const pattern = node.source.quasis.map((part) => part.value.raw).join('*');
    if (/^(?:\.\.?\/|\/)/.test(pattern)) return [pattern];
  }
  if (
    node.type !== 'CallExpression' ||
    node.callee.type !== 'MemberExpression' ||
    node.callee.object.type !== 'MetaProperty' ||
    node.callee.object.meta.name !== 'import' ||
    node.callee.property.type !== 'Identifier' ||
    node.callee.property.name !== 'glob'
  )
    return;
  const [patterns, options] = node.arguments;
  if (!patterns) return;
  if (
    options?.type === 'ObjectExpression' &&
    options.properties.some(
      (part) =>
        part.type === 'ObjectProperty' &&
        (part.key.type === 'Identifier' ? part.key.name : literal(part.key)) === 'query' &&
        /[?&](?:url|raw)(?:&|$)/.test(literal(part.value) ?? ''),
    )
  )
    return;
  const values = patterns.type === 'ArrayExpression' ? patterns.elements : [patterns];
  return values.map(literal).filter((item): item is string => Boolean(item));
}

export type SourceImports = { requests: Set<string>; globs: string[][] };

export function sourceImports(ast: Node): SourceImports {
  const requests = new Set<string>();
  const globs: string[][] = [];
  traverseFast(ast, (node) => {
    const patterns = globPatterns(node);
    if (patterns?.length) globs.push(patterns);
    const source = moduleSource(node);
    if (!source || /^(?:node:|https?:|data:|@sambl\/ui(?:-config)?(?:\/|$))/.test(source)) return;
    if (/[?&](?:raw|url)(?:&|$)/.test(source)) return;
    requests.add(source);
  });
  return { requests, globs };
}
