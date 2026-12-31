import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { source, templateFiles } from '../../packages/create-sambl-app/scripts/template-source.mjs';
import { scaffold } from '../../packages/create-sambl-app/src/scaffold.mjs';

const names = [
  'create-component',
  'create-api-layer',
  'create-feature',
  'create-route-screen',
  'seo',
  'sambl-ui-gen',
  'create-product-component',
  'independent-review',
  'project-intake',
];

for (const framework of ['next', 'tanstack']) {
  test(`${framework} starter provides current Sambl skills and instructions`, async (context) => {
    const directory = await mkdtemp(join(tmpdir(), 'sambl-skills-'));
    context.after(() => rm(directory, { recursive: true, force: true }));
    const target = join(directory, framework);
    await scaffold({ source, target, template: framework, files: templateFiles(framework) });
    const folder = pathToFileURL(`${target}/`);
    const packageJson = JSON.parse(await readFile(new URL('package.json', folder), 'utf8'));
    const instructions = await readFile(new URL('AGENTS.md', folder), 'utf8');
    const readme = await readFile(new URL('README.md', folder), 'utf8');
    assert.ok(packageJson.dependencies['@sambl/ui']);
    assert.ok(packageJson.dependencies['@sambl/icons']);
    assert.match(instructions, /@sambl\/ui/);
    assert.match(instructions, /sambl-ui-gen (?:list|show)/);
    assert.match(readme, /\.agents\/skills/);
    assert.match(readme, /\.claude\/skills/);
    assert.match(readme, /pnpm test:coverage/);
    assert.match(readme, /pnpm unused/);
    assert.match(readme, /pnpm test:e2e/);
    assert.match(readme, /docs\/brief\.md/);
    assert.equal(packageJson.scripts['test:e2e'], 'playwright test');
    assert.equal(packageJson.scripts['test:agents'], 'node scripts/validate-agent-skills.mjs');
    assert.match(packageJson.devDependencies['@axe-core/playwright'], /^4\.\d+\.\d+$/);
    assert.match(packageJson.devDependencies['@playwright/test'], /^1\.\d+\.\d+$/);
    assert.equal(packageJson.devDependencies['@biomejs/biome'], '2.6.12');
    assert.match(packageJson.scripts.test, /vitest run$/);
    assert.match(packageJson.scripts['test:coverage'], /vitest run --coverage$/);
    const biome = JSON.parse(await readFile(new URL('biome.json', folder), 'utf8'));
    assert.equal(biome.root, undefined);
    assert.equal(biome.javascript.globals, undefined);
    assert.doesNotMatch(JSON.stringify(biome), /create-icon-part|markdown\.tsx|figma/);
    assert.equal(await readFile(new URL('CLAUDE.md', folder), 'utf8'), '@AGENTS.md\n');
    const config = await readFile(new URL('.codex/config.toml', folder), 'utf8');
    for (const setting of [
      'personality = "pragmatic"',
      'approval_policy = "on-request"',
      'sandbox_mode = "workspace-write"',
      '[agents]',
      'max_threads = 4',
      'max_depth = 1',
    ]) {
      assert.ok(config.includes(setting), setting);
    }
    assert.deepEqual((await readdir(new URL('.codex/agents/', folder))).sort(), [
      'explorer.toml',
      'qa.toml',
      'reviewer.toml',
      'worker.toml',
    ]);
    assert.deepEqual((await readdir(new URL('.agents/skills/', folder))).sort(), [...names].sort());
    assert.match(await readFile(new URL('docs/brief.md', folder), 'utf8'), /docs\/product\.md/);
    assert.match(
      await readFile(new URL('docs/brief.md', folder), 'utf8'),
      /## 7\. Delivery criteria/,
    );
    assert.match(await readFile(new URL('e2e/starter.spec.ts', folder), 'utf8'), /AxeBuilder/);
    assert.match(
      await readFile(new URL('playwright.config.ts', folder), 'utf8'),
      /testDir: '.\/e2e'/,
    );
    assert.match(
      await readFile(new URL('Dockerfile', folder), 'utf8'),
      /FROM node:\d+[^\s]*-alpine/,
    );
    assert.match(
      await readFile(new URL('.githooks/pre-commit', folder), 'utf8'),
      /biome check --staged/,
    );
    assert.match(readme, /pnpm sambl-ui-config init/);
    assert.doesNotMatch(readme, /pnpm exec sambl-ui-config/);
    for (const name of names) {
      const skill = await readFile(new URL(`.agents/skills/${name}/SKILL.md`, folder), 'utf8');
      assert.match(skill, new RegExp(`^---\\nname: ${name}\\ndescription: .+\\n---\\n`));
      assert.doesNotMatch(
        skill,
        /sambl-ui-code code|sambl:check|lucide|\.sambl\/source|create-ui-primitive|apps\/web|monorepo|{{/,
      );
      assert.doesNotMatch(skill, /templates\/\[component-name\]/);
      const claude = await readFile(new URL(`.claude/skills/${name}/SKILL.md`, folder), 'utf8');
      assert.equal(claude, skill);
      for (const [, path] of skill.matchAll(
        /\]\(((?:\.\.\/create-product-component\/)?(?:templates|examples)\/[^)]+)\)/g,
      )) {
        const readAsset = (base) =>
          readFile(new URL(`${base}/skills/${name}/${path}`, folder), 'utf8');
        assert.equal(await readAsset('.agents'), await readAsset('.claude'));
      }
    }
    const route = await readFile(
      new URL('.agents/skills/create-route-screen/SKILL.md', folder),
      'utf8',
    );
    const seo = await readFile(new URL('.agents/skills/seo/SKILL.md', folder), 'utf8');
    const uiSkill = await readFile(new URL('.agents/skills/sambl-ui-gen/SKILL.md', folder), 'utf8');
    assert.match(
      route,
      framework === 'next' ? /src\/app\/<segment>\/page\.tsx/ : /createFileRoute/,
    );
    assert.match(seo, framework === 'next' ? /generateMetadata/ : /<HeadContent \/>/);
    const routerName = framework === 'next' ? 'next' : 'tanstack';
    assert.ok(route.includes(`pnpm sambl-ui-gen code link --input router=${routerName}`));
    assert.ok(uiSkill.includes(`pnpm sambl-ui-gen code link --input router=${routerName}`));
    assert.match(
      route,
      framework === 'next' ? /<Link asChild><NextLink href=/ : /<Link asChild><RouterLink to=/,
    );
    assert.doesNotMatch(instructions + readme + route + seo, /lucide|@sambl\/ui\.Root/);
    const product = await readFile(
      new URL('.agents/skills/create-product-component/examples/password-field.tsx', folder),
      'utf8',
    );
    assert.match(product, /onVisibleChange/);
    assert.doesNotMatch(product, /useState/);
    assert.match(
      await readFile(
        new URL(
          '.agents/skills/create-product-component/templates/controlled-text-field.tsx',
          folder,
        ),
        'utf8',
      ),
      /onChange/,
    );
  });
}

test('Next.js starter contains the official development MCP connection', async () => {
  const settings = JSON.parse(await readFile(join(source, 'next/.mcp.json'), 'utf8'));
  assert.deepEqual(settings.mcpServers['next-devtools'], {
    command: 'npx',
    args: ['-y', 'next-devtools-mcp@latest'],
  });
});
