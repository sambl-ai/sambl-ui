import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every prepack runs a clean build. Restore order matters when starting with no dist.
const packages = ['token-contract', 'ui-config', 'icons-generator', 'ui', 'icons'];
const root = fileURLToPath(new URL('../../', import.meta.url));
const output = join(root, '.temp', 'ui-pack');
await mkdir(output, { recursive: true });
export const destination = await mkdtemp(join(output, 'release-'));
const records = [];

function checkPaths(files, mapping) {
  if (typeof mapping === 'string') {
    const target = `package/${mapping.replace(/^\.\//, '')}`;
    if (target.includes('*')) {
      const [prefix, suffix] = target.split('*');
      assert(
        files.some((path) => path.startsWith(prefix) && path.endsWith(suffix)),
        target,
      );
    } else {
      assert(files.includes(target), target);
    }
    return;
  }
  for (const child of Object.values(mapping ?? {})) checkPaths(files, child);
}

for (const folder of packages) {
  const cwd = join(root, 'packages', folder);
  const { name, version } = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8'));
  execFileSync('pnpm', ['pack', '--pack-destination', destination], { cwd, stdio: 'inherit' });
  const file = `${name.slice(1).replace('/', '-')}-${version}.tgz`;
  const archive = join(destination, file);
  const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n');
  const extract = (path) =>
    execFileSync('tar', ['-xOzf', archive, `package/${path}`], { encoding: 'utf8' });
  const manifest = JSON.parse(extract('package.json'));
  assert.equal(manifest.name, name);
  assert.equal(manifest.devDependencies, undefined, `${name} contains development dependencies`);
  assert(!manifest.private && manifest.publishConfig?.access === 'public', name);
  assert.equal(manifest.license, 'MIT');
  assert.doesNotMatch(JSON.stringify(manifest), /"(?:workspace:|catalog:|link:|file:)/);
  checkPaths(files, [manifest.exports, manifest.bin, 'README.md', 'LICENSE']);
  if (folder === 'icons-generator') checkPaths(files, 'THIRD_PARTY_NOTICES.md');
  for (const script of Object.values(manifest.bin ?? {})) {
    assert.match(extract(script.replace(/^\.\//, '')), /^#!\/usr\/bin\/env node/);
  }
  const allowed = /^(?:dist\/|package\.json$|LICENSE$|README\.md$|scripts\/recipes\.mjs$)/;
  for (const path of files) {
    const relative = path.slice('package/'.length);
    assert(
      allowed.test(relative) ||
        (folder === 'icons-generator' && relative === 'THIRD_PARTY_NOTICES.md'),
      path,
    );
  }
  records.push({ name, version, file, bytes: (await stat(archive)).size, files: files.length });
}
console.table(records);
await writeFile(join(destination, 'manifest.json'), `${JSON.stringify(records, null, 2)}\n`);
console.log(destination);
