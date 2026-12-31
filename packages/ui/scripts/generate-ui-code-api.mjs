import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript/ast';
import { API } from 'typescript/sync';
import { recipeDependencies } from './internal/recipe-dependencies.mjs';
import { flatRootElement, intrinsicRootElement } from './internal/root-element.mjs';
import { authoredFunctionProps, propertyName } from './internal/root-props.mjs';
import { publicNames, semanticProps } from './internal/semantic-props.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const componentRoot = join(root, 'src/components');
const generatedRoot = join(root, 'src/generated');
const output = join(root, 'dist/ui-code-api.json');

if (process.argv.includes('--copy-json')) {
  await mkdir(dirname(output), { recursive: true });
  await copyFile(join(generatedRoot, 'ui-code-api.json'), output);
  await copyFile(
    join(generatedRoot, 'recipe-dependencies.json'),
    join(root, 'dist/recipe-dependencies.json'),
  );
  process.exit(0);
}

const packageInfo = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (typeof packageInfo.name !== 'string' || typeof packageInfo.version !== 'string') {
  throw new Error('@sambl/ui package metadata is incomplete');
}

const components = {};
const dependencies = {};
const api = new API();
const snapshot = api.createSnapshot({ openProjects: [join(root, 'tsconfig.json')] });
const project = snapshot.getConfiguredProject(join(root, 'tsconfig.json'));
if (!project) throw new Error('Could not open @sambl/ui TypeScript project');

function sourceAt(path) {
  for (const candidate of [`${path}.tsx`, `${path}.ts`, join(path, 'index.ts')]) {
    const source = project.program.getSourceFile(candidate);
    if (source) return source;
  }
  throw new Error(`Cannot resolve public component source: ${path}`);
}

function importedIdentifier(source, name) {
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings) continue;
    if (!ts.isNamedImports(statement.importClause.namedBindings)) continue;
    for (const element of statement.importClause.namedBindings.elements) {
      if (element.name.text !== name) continue;
      if (!ts.isStringLiteral(statement.moduleSpecifier)) break;
      if (!statement.moduleSpecifier.text.startsWith('.')) break;
      const path = join(dirname(source.fileName), statement.moduleSpecifier.text);
      return { source: sourceAt(path), name: element.propertyName?.text ?? name };
    }
  }
  return null;
}

function declaredIdentifier(source, name) {
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === name) {
        return declaration.initializer;
      }
    }
  }
  return null;
}

function exportedIdentifier(source, name) {
  for (const statement of source.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause) continue;
    if (!ts.isNamedExports(statement.exportClause)) continue;
    for (const element of statement.exportClause.elements) {
      if (element.name.text !== name || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const path = join(dirname(source.fileName), statement.moduleSpecifier.text);
      return { source: sourceAt(path), name: element.propertyName?.text ?? name };
    }
  }
  return null;
}

function returnedObject(source, name) {
  const declaration = source.statements.find(
    (statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name,
  );
  if (!declaration || !ts.isFunctionDeclaration(declaration)) return null;
  const returned = declaration.body?.statements.find(ts.isReturnStatement);
  return returned?.expression && ts.isObjectLiteralExpression(returned.expression)
    ? returned.expression
    : null;
}

function resolveIdentifier(source, name, visited) {
  const key = `${source.fileName}:${name}`;
  if (visited.has(key)) throw new Error(`Cyclic public component alias: ${key}`);
  const next = new Set(visited).add(key);
  const local = declaredIdentifier(source, name) ?? returnedObject(source, name);
  if (local) return partsOf(source, local, next);
  const external = importedIdentifier(source, name) ?? exportedIdentifier(source, name);
  if (external) return resolveIdentifier(external.source, external.name, next);
  throw new Error(`Cannot resolve public component parts: ${key}`);
}

function isAssignment(source, expression) {
  return (
    ts.isCallExpression(expression) && expression.expression.getText(source) === 'Object.assign'
  );
}
function partsOf(source, expression, visited = new Set(), prefix = '') {
  if (ts.isIdentifier(expression)) return resolveIdentifier(source, expression.text, visited);
  if (ts.isCallExpression(expression) && ts.isIdentifier(expression.expression)) {
    return resolveIdentifier(source, expression.expression.text, visited);
  }
  if (isAssignment(source, expression)) {
    const object = expression.arguments.find(ts.isObjectLiteralExpression);
    return object ? partsOf(source, object, visited, prefix) : null;
  }
  if (!ts.isObjectLiteralExpression(expression)) return null;
  return propertyParts(source, expression, visited, prefix);
}
function assignedValue(source, property) {
  const value = property.initializer ?? property.name;
  return ts.isIdentifier(value) ? declaredIdentifier(source, value.text) : value;
}
function propertyParts(source, expression, visited, prefix) {
  const parts = [];
  for (const property of expression.properties) {
    if (ts.isSpreadAssignment(property)) {
      const spread = partsOf(source, property.expression, visited);
      if (!spread) throw new Error(`Unresolved public component spread in ${source.fileName}`);
      parts.push(...spread.map((part) => (prefix ? `${prefix}.${part}` : part)));
      continue;
    }
    if (!ts.isPropertyAssignment(property) && !ts.isShorthandPropertyAssignment(property)) {
      throw new Error(`Unsupported public component part in ${source.fileName}`);
    }
    const name = propertyName(ts, property.name);
    if (!name) throw new Error(`Unnamed public component part in ${source.fileName}`);
    const path = prefix ? `${prefix}.${name}` : name;
    if (ts.isPropertyAssignment(property) && ts.isObjectLiteralExpression(property.initializer)) {
      parts.push(...partsOf(source, property.initializer, visited, path));
    } else {
      parts.push(path);
      const nested = assignedValue(source, property);
      if (nested && isAssignment(source, nested)) {
        parts.push(...(partsOf(source, nested, visited, path) ?? []));
      }
    }
  }
  return parts;
}

function factoryReturnsParts(source, name) {
  const external = importedIdentifier(source, name);
  return Boolean(external && returnedObject(external.source, external.name));
}

function compoundExports(source, names) {
  const entries = [];
  for (const name of names) {
    const expression = declaredIdentifier(source, name);
    if (!expression) continue;
    const supported =
      ts.isObjectLiteralExpression(expression) ||
      ts.isIdentifier(expression) ||
      isAssignment(source, expression) ||
      (ts.isCallExpression(expression) &&
        ts.isIdentifier(expression.expression) &&
        factoryReturnsParts(source, expression.expression.text));
    if (!supported) continue;
    const parts = partsOf(source, expression);
    if (parts) entries.push({ exportName: name, parts: [...new Set(parts)] });
  }
  return entries;
}

for (const entry of (await readdir(componentRoot, { withFileTypes: true })).sort((a, b) =>
  a.name.localeCompare(b.name),
)) {
  if (!entry.isDirectory()) continue;
  const indexPath = join(componentRoot, entry.name, 'index.ts');
  const sourcePath = join(componentRoot, entry.name, `${entry.name}.tsx`);
  const index = project.program.getSourceFile(indexPath);
  const source = project.program.getSourceFile(sourcePath);
  if (!index || !source) continue;
  const names = publicNames(index);
  for (const name of names) dependencies[name] = recipeDependencies(source, sourceAt);
  const exports = compoundExports(source, names);
  if (exports.length > 1) {
    throw new Error(`Ambiguous public compound API in ${entry.name}: ${exports.length} exports`);
  }
  if (exports.length === 1) {
    const expression = declaredIdentifier(source, exports[0].exportName);
    const rootElement = expression ? intrinsicRootElement(source, expression) : null;
    const states = semanticProps(entry.name);
    const authored = Object.fromEntries(
      exports[0].parts
        .filter((part) => !part.includes('.'))
        .map((part) => [
          part,
          {
            ...authoredFunctionProps(ts, source, part, { declaredIdentifier, importedIdentifier }),
            ...states[part],
          },
        ])
        .filter(([, props]) => Object.keys(props).length),
    );
    // Both public intents are backed by the chip recipe. A prop here would
    // reintroduce options that a project has omitted from that recipe.
    if (entry.name === 'chips') {
      for (const part of ['Root', 'Item']) {
        if (authored[part]) delete authored[part].intent;
      }
    }
    const { Root: props, ...partProps } = authored;
    components[entry.name] = {
      ...exports[0],
      ...(entry.name === 'chips' ? { axisSources: { intent: 'items.chip' } } : {}),
      ...(rootElement ? { rootElement } : {}),
      ...(props ? { props } : {}),
      ...(Object.keys(partProps).length ? { partProps } : {}),
    };
  } else {
    for (const name of names) {
      // A flat component can share a barrel with helpers such as createToaster.
      if (!/^[A-Z]/.test(name)) continue;
      const expression = declaredIdentifier(source, name);
      const key = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
      const rootElement = flatRootElement(source, expression);
      const props = {
        ...authoredFunctionProps(ts, source, name, { declaredIdentifier, importedIdentifier }),
        ...semanticProps(key).Root,
      };
      components[key] = {
        exportName: name,
        parts: [],
        ...(rootElement ? { rootElement } : {}),
        ...(Object.keys(props).length ? { props } : {}),
      };
    }
  }
}
snapshot.dispose();
api.close();
if (Object.keys(components).length < 49) throw new Error('Incomplete public compound API');
const manifest = {
  schemaVersion: 1,
  package: { name: packageInfo.name, version: packageInfo.version },
  components,
};
const json = `${JSON.stringify(manifest, null, 2)}\n`;
await mkdir(generatedRoot, { recursive: true });
await writeFile(join(generatedRoot, 'ui-code-api.json'), json);
await writeFile(join(generatedRoot, 'recipe-dependencies.json'), JSON.stringify(dependencies));
await writeFile(
  join(generatedRoot, 'ui-code-api.ts'),
  `// Generated from public compound component source. Do not edit.\nexport const uiCodeApiManifest = ${JSON.stringify(manifest, null, 2)} as const;\n`,
);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, json);
