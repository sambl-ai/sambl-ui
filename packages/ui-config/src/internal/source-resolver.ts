import fs, { existsSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, resolve } from 'node:path';

/** Node-only source resolution shared by Next.js and CLI entry analysis. */
export async function createSourceResolver(root: string, tsconfigPath?: string) {
  const { default: enhanced } = await import('enhanced-resolve');
  const tsconfig = (tsconfigPath ? [tsconfigPath] : ['tsconfig.json', 'jsconfig.json'])
    .map((path) => resolve(root, path))
    .find(existsSync);
  const resolveRequest = enhanced.create.promise({
    // Don't retain the library's global file cache between dev rebuilds.
    fileSystem: fs,
    extensions: ['.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs', '.cts', '.cjs'],
    extensionAlias: {
      '.js': ['.js', '.ts', '.tsx'],
      '.jsx': ['.jsx', '.tsx'],
      '.mjs': ['.mjs', '.mts'],
      '.cjs': ['.cjs', '.cts'],
    },
    conditionNames: ['browser', 'import', 'module', 'default', 'node'],
    mainFields: ['browser', 'module', 'main'],
    tsconfig,
  });
  return async (request: string, importer: string) => {
    if (isBuiltin(request)) return;
    try {
      const target = await resolveRequest(dirname(importer), request);
      return target || undefined;
    } catch (error) {
      // Generated files and bundler-only imports may not exist on the first pass.
      if (error instanceof Error && error.message.startsWith("Can't resolve ")) return;
      throw error;
    }
  };
}
