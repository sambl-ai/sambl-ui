function typeAlias(ts, source, name) {
  const declaration = source.statements.find(
    (statement) => ts.isTypeAliasDeclaration(statement) && statement.name.text === name,
  );
  return declaration && ts.isTypeAliasDeclaration(declaration) ? declaration.type : null;
}

function objectKeys(ts, source, name, declaredIdentifier) {
  const expression = declaredIdentifier(source, name);
  const object = expression && ts.isAsExpression(expression) ? expression.expression : expression;
  if (!object || !ts.isObjectLiteralExpression(object)) return [];
  return object.properties
    .map((property) => propertyName(ts, property.name))
    .filter((value) => typeof value === 'string');
}

function literalPropValues(
  ts,
  source,
  node,
  importedIdentifier,
  declaredIdentifier,
  visited = new Set(),
) {
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return [node.literal.text];
  if (ts.isUnionTypeNode(node))
    return node.types.flatMap((member) =>
      literalPropValues(ts, source, member, importedIdentifier, declaredIdentifier, visited),
    );
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText();
    if (name === 'ResponsiveValue' && node.typeArguments?.[0])
      return literalPropValues(
        ts,
        source,
        node.typeArguments[0],
        importedIdentifier,
        declaredIdentifier,
        visited,
      );
    if (visited.has(`${source.fileName}:${name}`)) return [];
    const next = new Set(visited).add(`${source.fileName}:${name}`);
    const local = typeAlias(ts, source, name);
    if (local)
      return literalPropValues(ts, source, local, importedIdentifier, declaredIdentifier, next);
    const external = importedIdentifier(source, name);
    if (external)
      return literalPropValues(
        ts,
        external.source,
        typeAlias(ts, external.source, external.name) ?? node,
        importedIdentifier,
        declaredIdentifier,
        next,
      );
  }
  if (ts.isTypeOperatorNode(node) && node.operator === ts.SyntaxKind.KeyOfKeyword) {
    const query = node.type;
    if (ts.isTypeQueryNode(query) && ts.isIdentifier(query.exprName))
      return objectKeys(ts, source, query.exprName.text, declaredIdentifier);
  }
  return [];
}

function acceptsCustomObject(ts, source, node, importedIdentifier, visited = new Set()) {
  if (ts.isTypeLiteralNode(node)) return true;
  if (ts.isUnionTypeNode(node))
    return node.types.some((member) =>
      acceptsCustomObject(ts, source, member, importedIdentifier, visited),
    );
  if (!ts.isTypeReferenceNode(node)) return false;
  const name = node.typeName.getText();
  if (name === 'ResponsiveValue' && node.typeArguments?.[0])
    return acceptsCustomObject(ts, source, node.typeArguments[0], importedIdentifier, visited);
  if (visited.has(`${source.fileName}:${name}`)) return false;
  const next = new Set(visited).add(`${source.fileName}:${name}`);
  const local = typeAlias(ts, source, name);
  if (local) return acceptsCustomObject(ts, source, local, importedIdentifier, next);
  const external = importedIdentifier(source, name);
  return external
    ? acceptsCustomObject(
        ts,
        external.source,
        typeAlias(ts, external.source, external.name) ?? node,
        importedIdentifier,
        next,
      )
    : false;
}

function authoredMembers(ts, source, type, visited = new Set()) {
  if (ts.isTypeLiteralNode(type)) return type.members;
  if (ts.isIntersectionTypeNode(type))
    return type.types.flatMap((member) => authoredMembers(ts, source, member, visited));
  if (!ts.isTypeReferenceNode(type)) return [];
  const name = type.typeName.getText();
  if (visited.has(name)) return [];
  const alias = typeAlias(ts, source, name);
  if (alias) return authoredMembers(ts, source, alias, new Set(visited).add(name));
  const declaration = source.statements.find(
    (statement) => ts.isInterfaceDeclaration(statement) && statement.name.text === name,
  );
  return declaration && ts.isInterfaceDeclaration(declaration) ? declaration.members : [];
}

export function authoredFunctionProps(
  ts,
  source,
  functionName,
  { declaredIdentifier, importedIdentifier },
) {
  const declaration = source.statements.find(
    (statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === functionName,
  );
  if (!declaration || !ts.isFunctionDeclaration(declaration)) return {};
  const type = declaration.parameters[0]?.type;
  if (!type) return {};
  const members = authoredMembers(ts, source, type);
  const props = {};
  for (const property of members) {
    if (!ts.isPropertySignatureDeclaration(property) || !property.type || !property.name) continue;
    const name = propertyName(ts, property.name);
    if (!name) continue;
    const values = [
      ...new Set(
        literalPropValues(ts, source, property.type, importedIdentifier, declaredIdentifier),
      ),
    ];
    if (values.length)
      props[name] = {
        values,
        ...(acceptsCustomObject(ts, source, property.type, importedIdentifier)
          ? { acceptsCustom: true }
          : {}),
      };
  }
  return props;
}

export function propertyName(ts, name) {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : null;
}
