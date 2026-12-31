import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { isDirectory } from './project-discovery';
import { isMarkdown, isSource } from './source-paths';

const appFiles = new Set([
  'page',
  'layout',
  'default',
  'template',
  'loading',
  'error',
  'not-found',
  'global-error',
  'global-not-found',
  'forbidden',
  'unauthorized',
  'route',
]);

export type NextSettings = {
  distDir?: string;
  pageExtensions?: readonly string[];
  typescript?: { tsconfigPath?: string };
};

async function rootFor(root: string, folder: string) {
  for (const directory of [join(root, folder), join(root, 'src', folder)]) {
    if (await isDirectory(directory)) return directory;
  }
}

async function routes(root: string, router: 'app' | 'pages', extensions: readonly string[]) {
  const start = await rootFor(root, router);
  const paths: string[] = [];
  function matches(name: string) {
    if (
      (!isSource(name) && !isMarkdown(name)) ||
      /\.(?:spec|test|stories|story)\.(?:[cm]?[jt]sx?|mdx?)$/i.test(name)
    )
      return false;
    return extensions.some(
      (extension) =>
        name.endsWith(`.${extension}`) &&
        (router === 'pages' || appFiles.has(name.slice(0, -extension.length - 1))),
    );
  }
  async function visit(directory: string) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = entry.name;
      if (name.startsWith('.') || name === 'node_modules') continue;
      const file = join(directory, name);
      if (entry.isDirectory()) {
        if (router === 'app' && name.startsWith('_')) continue;
        if (router === 'pages' && ((directory === start && name === 'api') || name === '__tests__'))
          continue;
        await visit(file);
        continue;
      }
      if (entry.isFile() && matches(name)) paths.push(file);
    }
  }
  if (start) await visit(start);
  return paths;
}

export async function routeEntries(
  root: string,
  extensions = ['tsx', 'ts', 'jsx', 'js'] as readonly string[],
) {
  const [app, pages] = await Promise.all([
    routes(root, 'app', extensions),
    routes(root, 'pages', extensions),
  ]);
  return [...app, ...pages].sort();
}
