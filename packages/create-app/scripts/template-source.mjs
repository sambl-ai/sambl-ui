import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const source = fileURLToPath(new URL('../templates/', import.meta.url));

// Only tracked template sources are safe to distribute, including on a developer machine.
export function templateFiles(template) {
  const names = execFileSync('git', ['ls-files', '-z', '--', 'common', template], {
    cwd: source,
    encoding: 'utf8',
  });
  return names
    .split('\0')
    .filter(Boolean)
    .sort()
    .map((file) => ({
      path: file.slice(file.indexOf('/') + 1),
      file,
    }));
}
