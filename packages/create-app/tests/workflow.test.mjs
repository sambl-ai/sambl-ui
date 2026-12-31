import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstat, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { source, templateFiles } from '../scripts/template-source.mjs';
import { scaffold } from '../src/scaffold.mjs';

const destinationRoot = await mkdtemp(join(tmpdir(), 'sambl-starter-workflow-'));
after(() => rm(destinationRoot, { recursive: true, force: true }));

for (const template of ['next', 'tanstack']) {
  for (const layout of ['single', 'monorepo']) {
    test(`${template} ${layout} includes project intake, browser checks, Docker, and opt-in hooks`, async () => {
      const target = join(destinationRoot, `${template}-${layout}`);
      await scaffold({
        source,
        target,
        template,
        layout,
        files: templateFiles(template),
      });
      const app = layout === 'monorepo' ? join(target, 'apps/web') : target;
      const [manifest, brief, skill, playwright, browserTest, docker, hook] = await Promise.all([
        readFile(join(app, 'package.json'), 'utf8').then(JSON.parse),
        readFile(join(app, 'docs/brief.md'), 'utf8'),
        readFile(join(target, '.agents/skills/project-intake/SKILL.md'), 'utf8'),
        readFile(join(app, 'playwright.config.ts'), 'utf8'),
        readFile(join(app, 'e2e/starter.spec.ts'), 'utf8'),
        readFile(join(target, 'Dockerfile'), 'utf8'),
        lstat(join(target, '.githooks/pre-commit')),
      ]);
      assert.match(brief, /docs\/product\.md/);
      assert.match(brief, /## 7\. Delivery criteria/);
      assert.match(skill, /project-intake/);
      assert.match(playwright, /testDir: '.\/e2e'/);
      assert.match(browserTest, /AxeBuilder/);
      assert.match(docker, /^FROM node:26\.\d+\.\d+-alpine@sha256:[a-f0-9]{64} AS build/m);
      assert.match(docker, /^FROM alpine:[\d.]+@sha256:[a-f0-9]{64}$/m);
      assert.doesNotMatch(docker, /corepack|{{|^# (?:next|tanstack)/m);
      const appPath = layout === 'monorepo' ? 'apps/web/' : '';
      const server = template === 'next' ? `${appPath}server.js` : '.output/server/index.mjs';
      assert.ok(docker.includes(`CMD ["node", "${server}"]`));
      assert.equal(docker.match(/^CMD /gm)?.length, 1);
      assert.match(docker, /COPY --from=build/);
      assert.match(docker, /USER node/);
      assert.match(await readFile(join(target, '.dockerignore'), 'utf8'), /\*\*\/\.npmrc/);
      assert.equal(manifest.scripts['test:e2e'], 'playwright test');
      assert.equal(manifest.scripts['hooks:install'], 'node scripts/install-git-hooks.mjs');
      assert.ok(hook.mode & 0o111);
      assert.equal((await stat(join(target, '.githooks/commit-msg'))).isFile(), true);
      const validate = spawnSync('node', [join(app, 'scripts/validate-agent-skills.mjs')], {
        cwd: target,
        encoding: 'utf8',
      });
      assert.equal(validate.status, 0, validate.stderr);
      const paths =
        template === 'next'
          ? ['app/layout.tsx', 'app/page.tsx', 'providers.tsx']
          : ['routes/index.tsx', 'routes/__root.tsx'];
      for (const path of [
        ...paths,
        'components/starter-home/index.ts',
        'lib/index.ts',
        'utils/index.ts',
        'types/index.ts',
      ]) {
        assert.ok((await stat(join(app, 'src', path))).isFile());
      }
      await assert.rejects(lstat(join(app, 'app')), { code: 'ENOENT' });
      const instructions = await readFile(join(app, 'AGENTS.md'), 'utf8');
      const readme = await readFile(join(app, 'README.md'), 'utf8');
      assert.doesNotMatch(instructions + readme + skill, /<!--|{{(?:appPath|template|framework)}}/);
      assert.match(readme, template === 'next' ? /src\/app\/page/ : /src\/routes\/index/);
      if (layout === 'single') {
        assert.doesNotMatch(instructions + skill + readme, /apps\/web|monorepo|Turborepo/);
      }
      if (layout === 'monorepo') {
        assert.match(instructions, /apps\/web/);
        for (const path of [
          '.agents',
          '.claude',
          '.codex',
          '.githooks',
          'Dockerfile',
          '.mcp.json',
        ]) {
          await assert.rejects(lstat(join(app, path)), { code: 'ENOENT' });
        }
        const rootManifest = JSON.parse(await readFile(join(target, 'package.json'), 'utf8'));
        assert.deepEqual(rootManifest.engines, manifest.engines);
        assert.equal(
          rootManifest.devDependencies['@biomejs/biome'],
          manifest.devDependencies['@biomejs/biome'],
        );
        assert.match(rootManifest.scripts['test:e2e'], /turbo run test:e2e/);
        assert.match(rootManifest.scripts['hooks:install'], /apps\/web\/scripts/);
        assert.match(
          await readFile(join(target, '.agents/skills/project-intake/SKILL.md'), 'utf8'),
          /apps\/web\/docs\/brief\.md/,
        );
      }
    });
  }
}

test('hook installation preserves existing Git hooks and checks a new repository', async () => {
  const target = join(destinationRoot, 'hook-safety');
  await scaffold({ source, target, template: 'next', files: templateFiles('next') });
  const init = spawnSync('git', ['init', '-q', target], { encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  const install = () =>
    spawnSync('node', [join(target, 'scripts/install-git-hooks.mjs')], {
      cwd: target,
      encoding: 'utf8',
    });
  const config = (...args) =>
    spawnSync('git', ['config', '--local', ...args], { cwd: target, encoding: 'utf8' });
  await writeFile(join(target, '.git/hooks/pre-commit'), '#!/bin/sh\nexit 0\n');
  assert.notEqual(install().status, 0);
  assert.notEqual(config('--get', 'core.hooksPath').status, 0);
  await rm(join(target, '.git/hooks/pre-commit'));
  assert.equal(config('core.hooksPath', '.custom-hooks').status, 0);
  assert.notEqual(install().status, 0);
  assert.equal(config('--get', 'core.hooksPath').stdout.trim(), '.custom-hooks');
  assert.equal(config('--unset', 'core.hooksPath').status, 0);
  const globalConfig = join(destinationRoot, 'global-gitconfig');
  assert.equal(
    spawnSync('git', ['config', '--file', globalConfig, 'core.hooksPath', '.global-hooks']).status,
    0,
  );
  const globalInstall = spawnSync('node', [join(target, 'scripts/install-git-hooks.mjs')], {
    cwd: target,
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: globalConfig },
  });
  assert.notEqual(globalInstall.status, 0);
  assert.notEqual(config('--get', 'core.hooksPath').status, 0);
  assert.equal(install().status, 0);
  assert.equal(config('--get', 'core.hooksPath').stdout.trim(), '.githooks');
  const message = join(target, 'MESSAGE');
  await writeFile(message, 'feat(starter): add first route\n');
  assert.equal(
    spawnSync('node', [join(target, 'scripts/check-commit-message.mjs'), message]).status,
    0,
  );
  await writeFile(message, 'unstructured commit\n');
  assert.notEqual(
    spawnSync('node', [join(target, 'scripts/check-commit-message.mjs'), message]).status,
    0,
  );
});

test('hook installation refuses to change an unrelated parent Git repository', async () => {
  const parent = join(destinationRoot, 'parent-repository');
  const target = join(parent, 'nested-app');
  await scaffold({ source, target, template: 'next', files: templateFiles('next') });
  assert.equal(spawnSync('git', ['init', '-q', parent]).status, 0);
  const install = spawnSync('node', [join(target, 'scripts/install-git-hooks.mjs')], {
    cwd: target,
    encoding: 'utf8',
  });
  assert.notEqual(install.status, 0);
  assert.match(install.stderr, /generated app root/);
  assert.notEqual(
    spawnSync('git', ['config', '--local', '--get', 'core.hooksPath'], { cwd: parent }).status,
    0,
  );
});
