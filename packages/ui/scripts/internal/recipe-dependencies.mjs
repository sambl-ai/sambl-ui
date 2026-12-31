import { dirname, join } from 'node:path';
import * as ts from 'typescript/ast';
export function recipeDependencies(source, sourceAt, seen = new Set()) {
  if (seen.has(source.fileName)) return [];
  seen.add(source.fileName);
  const keys = new Set();
  for (const line of source.statements) {
    if (!ts.isImportDeclaration(line) && !ts.isExportDeclaration(line)) continue;
    if (
      line.isTypeOnly ||
      line.importClause?.isTypeOnly ||
      !line.moduleSpecifier ||
      !ts.isStringLiteral(line.moduleSpecifier)
    )
      continue;
    const path = line.moduleSpecifier.text;
    if (!path.startsWith('.') || path.endsWith('.svg')) continue;
    const key = path.split('generated/recipes/')[1];
    if (key) {
      keys.add(key);
      continue;
    }
    for (const nested of recipeDependencies(
      sourceAt(join(dirname(source.fileName), path)),
      sourceAt,
      seen,
    ))
      keys.add(nested);
  }
  return [...keys].sort();
}
