import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { forEachProject, run } from './projects.mjs';

const { values } = parseArgs({
  options: {
    packs: { type: 'string' },
    scan: { type: 'boolean' },
    manager: { type: 'string', default: 'pnpm' },
  },
});
const lockfileArgs = new Map([
  ['pnpm', ['--lockfile-only', '--no-frozen-lockfile']],
  ['npm', ['--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund']],
  ['yarn', ['--mode=update-lockfile']],
  ['bun', ['--lockfile-only', '--ignore-scripts']],
]);
const manager = values.manager;
assert.ok(lockfileArgs.has(manager), 'Choose pnpm, npm, yarn or bun for --manager');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

async function homePage(origin) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const response = await fetch(origin, { signal: AbortSignal.timeout(3000) }).catch(() => null);
    if (response) {
      assert.equal(response.status, 200);
      return response.text();
    }
    await delay(250);
  }
  throw new Error(`Server at ${origin} did not start`);
}

async function probe(image) {
  const id = docker(
    'run',
    '--detach',
    '--pull=never',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--publish',
    '127.0.0.1::3000',
    image,
  );
  try {
    const origin = `http://${docker('port', id, '3000/tcp')}`;
    const html = await homePage(origin);
    assert.match(html, /Start building with/);
    const assets = Array.from(
      html.matchAll(/(?:href|src)="(\/(?:assets|_next\/static)\/[^"]+\.(css|js)(?:\?[^"]*)?)"/g),
      ([, path, type]) => [type, path],
    );
    const files = new Map(assets);
    assert.ok(files.has('js') && files.has('css'), 'Missing client JavaScript or CSS');
    for (const path of [...files.values(), '/favicon.ico', '/favicon.svg', '/missing-page']) {
      const response = await fetch(new URL(path, origin), {
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      });
      assert.equal(response.status, path === '/missing-page' ? 404 : 200, path);
      assert.ok((await response.arrayBuffer()).byteLength > 0, path);
    }
    const uid = docker('exec', id, 'id', '-u');
    assert.notEqual(uid, '0');
    const version = docker('exec', id, 'node', '--version');
    console.log(
      image,
      version,
      'uid',
      uid,
      'bytes',
      docker('image', 'inspect', '--format', '{{.Size}}', image),
      'smoke passed',
    );
  } catch (error) {
    spawnSync('docker', ['logs', id], { stdio: 'inherit' });
    throw error;
  } finally {
    docker('rm', '-f', id);
  }
}

async function check({ template, layout, project }) {
  const args =
    manager === 'yarn' &&
    execFileSync('yarn', ['--version'], { cwd: project, encoding: 'utf8' }).startsWith('1.')
      ? ['--ignore-scripts']
      : lockfileArgs.get(manager);
  run(manager, ['install', ...args], project);
  const image = `sambl-test-${process.pid}-${manager}-${template}-${layout}`;
  run('docker', ['build', '--tag', image, '.'], project);
  try {
    await probe(image);
    if (values.scan)
      run('trivy', [
        'image',
        '--image-src',
        'docker',
        '--scanners',
        'vuln',
        '--exit-code',
        '1',
        image,
      ]);
  } finally {
    docker('image', 'rm', image);
  }
}

await forEachProject(values, check);
