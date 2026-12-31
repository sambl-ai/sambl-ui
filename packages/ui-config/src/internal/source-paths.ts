import { glob, readdir } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isProjectFile } from './project-discovery';

export type ResolveSource = (request: string, importer: string) => Promise<string | undefined>;

export function isSource(file: string) {
  return /\.[cm]?[jt]sx?$/i.test(file) && !/\.d\.[cm]?ts$/i.test(file);
}

export const isMarkdown = (file: string) => /\.mdx?$/i.test(file);

export function linkedSource(id: string | undefined, ignored: readonly string[], markdown = false) {
  if (!id || !isAbsolute(id)) return;
  const file = resolve(id.split(/[?#]/, 1)[0]);
  if (
    (!isSource(file) && !(markdown && isMarkdown(file))) ||
    ignored.some((dir) => file === dir || file.startsWith(dir + sep))
  )
    return;
  return file;
}

export function fallbackCandidate(root: string, file: string, ignored: readonly string[]) {
  if (!isProjectFile(root, file, ignored)) return false;
  const path = relative(root, file);
  return (
    !/(^|[\\/])(?:__tests__|__fixtures__|__mocks__|tests?|e2e|docs?|stories|storybook|fixtures|examples)(?:[\\/]|$)/i.test(
      path,
    ) && !/\.(?:spec|test|stories|story|docs)\.[cm]?[jt]sx?$/i.test(file)
  );
}

export async function* fallbackSources(
  root: string,
  ignored: readonly string[],
  directory = root,
): AsyncGenerator<string> {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (!fallbackCandidate(root, file, ignored)) continue;
    if (entry.isDirectory()) yield* fallbackSources(root, ignored, file);
    else if (entry.isFile() && isSource(file)) yield file;
  }
}

// Expand each glob call separately. A negative pattern in one call cannot exclude another's files.
export async function* globSources(
  root: string,
  file: string,
  patterns: string[],
  resolveAlias?: ResolveSource,
) {
  const include: string[] = [];
  const exclude: string[] = ['**/node_modules/**'];
  const base = dirname(file);
  for (const pattern of patterns) {
    const request = pattern.replace(/^!/, '');
    const path = request.startsWith('/')
      ? resolve(root, `.${request}`)
      : request.startsWith('.')
        ? request
        : await resolveAlias?.(request, file);
    if (!path) continue;
    const targets = pattern.startsWith('!') ? exclude : include;
    targets.push((isAbsolute(path) ? relative(base, path) : path).replaceAll('\\', '/'));
  }
  if (!include.length) return;
  for await (const path of glob(include, { cwd: base, exclude })) yield resolve(base, path);
}
