import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { source, templateFiles } from '../scripts/template-source.mjs';
import { scaffold } from '../src/scaffold.mjs';

async function readGuide(file) {
  const markdown = await readFile(file, 'utf8');
  assert.doesNotMatch(markdown, /<!--|\{\{(?:appPath|framework|template)\}\}/);
  for (const [, link] of markdown.matchAll(/\]\(([^)#]+)\)/g)) {
    if (!/^https?:/.test(link)) await access(resolve(dirname(file), link));
  }
  return markdown;
}

for (const [template, layout, packageManager] of [
  ['next', 'single', 'pnpm'],
  ['next', 'monorepo', 'npm'],
  ['tanstack', 'single', 'yarn'],
  ['tanstack', 'monorepo', 'bun'],
]) {
  test(`${template} ${layout} links the brief, both intake skills and a matching handoff`, async (t) => {
    const temp = await mkdtemp(join(tmpdir(), 'sambl-brief-'));
    t.after(() => rm(temp, { recursive: true, force: true }));
    const target = join(temp, 'desk');
    await scaffold({
      source,
      target,
      template,
      layout,
      packageManager,
      files: templateFiles(template),
    });
    const app = layout === 'single' ? target : join(target, 'apps/web');
    const brief = await readGuide(join(app, 'docs/brief.md'));
    assert.match(brief, /\.agents\/skills\/project-intake\/SKILL\.md/);
    const record = await readGuide(join(app, 'docs/product.template.md'));
    await assert.rejects(access(join(app, 'docs/product.md')), { code: 'ENOENT' });

    for (const agent of ['.agents', '.claude']) {
      const skill = join(target, agent, 'skills/project-intake');
      const index = await readGuide(join(skill, 'SKILL.md'));
      assert.match(index, /docs\/product\.template\.md/);
      const example = await readGuide(join(skill, 'examples/festival-check-in.md'));
      const headings = /^## .+/gm;
      assert.deepEqual(example.match(headings), record.match(headings));
      assert.ok(
        example.includes(template === 'next' ? 'src/app/page.tsx' : 'src/routes/index.tsx'),
      );

      const handoff = await readGuide(join(skill, 'references/sambl-design-handoff.md'));
      const runner = packageManager === 'npm' ? 'npx' : packageManager;
      const calls = Object.fromEntries(
        Array.from(handoff.matchAll(/`(\w+)\((\{.+?\})\)`/g), ([, name, json]) => [
          name,
          JSON.parse(json),
        ]),
      );
      assert.ok(
        handoff.includes(`${runner} sambl-ui-gen list --query ${calls.search_ui_code.query}`),
      );
      assert.ok(
        handoff.includes(`${runner} sambl-ui-gen show ${calls.get_ui_code_context.component}`),
      );
      const { component, selection } = calls.generate_ui_code;
      assert.ok(
        handoff.includes(
          `${runner} sambl-ui-gen code ${component} --input example=${selection.inputs.example} --prop showMask=${selection.props.showMask}`,
        ),
      );
      assert.ok(
        handoff.includes(`${runner} sambl-ui-gen project ${calls.prepare_ui_project.action}`),
      );
    }
  });
}
