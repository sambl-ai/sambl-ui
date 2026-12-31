import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function git(args, cwd) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' });
}

const rootResult = git(['rev-parse', '--show-toplevel']);
if (rootResult.status !== 0) throw new Error('Initialize Git before installing hooks.');
const root = realpathSync(rootResult.stdout.trim());
const app = realpathSync(dirname(dirname(fileURLToPath(import.meta.url))));
const rootManifest = join(root, 'package.json');
const isGeneratedMonorepo =
  join(root, 'apps', 'web') === app &&
  existsSync(rootManifest) &&
  JSON.parse(readFileSync(rootManifest, 'utf8')).scripts?.['hooks:install'] ===
    'node apps/web/scripts/install-git-hooks.mjs';
if (root !== app && !isGeneratedMonorepo) {
  throw new Error('Initialize Git at the generated app root before installing Sambl hooks.');
}
if (!existsSync(join(root, '.githooks', 'pre-commit'))) {
  throw new Error('Missing tracked .githooks in the Git root.');
}
const configured = git(['config', '--get', 'core.hooksPath'], root);
const currentPath = configured.status === 0 ? configured.stdout.trim() : '';
if (currentPath && currentPath !== '.githooks') {
  throw new Error(
    `Existing core.hooksPath points to ${currentPath}. Review it before enabling Sambl hooks.`,
  );
}
if (!currentPath) {
  const defaultHooks = git(['rev-parse', '--git-path', 'hooks'], root);
  if (defaultHooks.status !== 0) throw new Error('Could not locate the Git hooks directory.');
  const found = defaultHooks.stdout.trim();
  const directory = isAbsolute(found) ? found : resolve(root, found);
  for (const name of ['pre-commit', 'commit-msg']) {
    if (existsSync(join(directory, name))) {
      throw new Error(
        `Existing ${name} hook in ${directory}. Review it before enabling Sambl hooks.`,
      );
    }
  }
}
const result = git(['config', '--local', 'core.hooksPath', '.githooks'], root);
if (result.status !== 0) throw new Error('Could not activate Git hooks.');
console.log('Git hooks installed for this repository.');
