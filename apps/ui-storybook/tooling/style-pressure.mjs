import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const argument = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? (args[index + 1] ?? fallback) : fallback;
};
const baseUrl = argument('--base-url', 'http://127.0.0.1:6006');
const output = resolve(argument('--output', '.temp/style-pressure.json'));
const budgets = {
  stylesheets: 32,
  rules: 2_500,
  inheritedRules: 80,
  inheritedVariables: 3_500,
  matchedBytes: 1_200_000,
};
const cases = [
  {
    name: 'Button',
    story: 'primitives-button--playground',
    selector: '[data-sambl-root="button"]',
  },
  {
    name: 'RichIcon',
    story: 'primitives-rich-icon--playground',
    selector: '[data-sambl-root="rich-icon"]',
  },
  {
    name: 'Typography',
    story: 'foundations-style-props--tokens-and-raw-css',
    selector: '[data-sambl-root="typography"]',
  },
];

function propertyCounts(styles) {
  const declarations = styles.flatMap((style) =>
    (style?.cssProperties ?? []).filter((property) => !property.disabled && !property.implicit),
  );
  return {
    declarations: declarations.length,
    customProperties: declarations.filter((property) => property.name.startsWith('--')).length,
  };
}

async function inspect(page, session, selector) {
  const stylesheets = await page.evaluate(() => {
    const visited = new Set();
    let rules = 0;
    let declarations = 0;
    let customProperties = 0;
    let unreadable = 0;
    const visitRules = (entries) => {
      for (const rule of entries) {
        rules += 1;
        if ('style' in rule) {
          declarations += rule.style.length;
          customProperties += Array.from(rule.style).filter((name) => name.startsWith('--')).length;
        }
        if ('styleSheet' in rule && rule.styleSheet) visitSheet(rule.styleSheet);
        else if ('cssRules' in rule) visitRules(rule.cssRules);
      }
    };
    const visitSheet = (sheet) => {
      if (visited.has(sheet)) return;
      visited.add(sheet);
      try {
        visitRules(sheet.cssRules);
      } catch {
        unreadable += 1;
      }
    };
    for (const sheet of document.styleSheets) visitSheet(sheet);
    return {
      topLevelSheets: document.styleSheets.length,
      sheetsIncludingImports: visited.size,
      samblRuntimeSheets: document.querySelectorAll('style[data-precedence^="sambl-"]').length,
      rules,
      declarations,
      customProperties,
      unreadable,
    };
  });
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  assert.ok(nodeId, `Expected rendered element ${selector}`);
  const start = performance.now();
  const matched = await session.send('CSS.getMatchedStylesForNode', { nodeId });
  const elapsedMs = Math.round((performance.now() - start) * 100) / 100;
  const ownRules = matched.matchedCSSRules ?? [];
  const inherited = matched.inherited ?? [];
  const inheritedRules = inherited.flatMap((ancestor) => ancestor.matchedCSSRules ?? []);
  return {
    stylesheets,
    matched: {
      ownRules: ownRules.length,
      ...propertyCounts([matched.inlineStyle, ...ownRules.map(({ rule }) => rule.style)]),
      inheritedAncestors: inherited.length,
      inheritedRules: inheritedRules.length,
      inherited: propertyCounts([
        ...inherited.map((ancestor) => ancestor.inlineStyle),
        ...inheritedRules.map(({ rule }) => rule.style),
      ]),
      payloadBytes: Buffer.byteLength(JSON.stringify(matched)),
      elapsedMs,
    },
  };
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const results = [];
  for (const sample of cases) {
    const url = `${baseUrl}/iframe.html?id=${sample.story}&viewMode=story&globals=theme:light;platform:web`;
    await page.goto(url);
    await page.locator(sample.selector).first().waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const before = await inspect(page, session, sample.selector);
    await page.reload();
    await page.locator(sample.selector).first().waitFor({ state: 'visible' });
    await page.waitForLoadState('networkidle');
    const reloaded = await inspect(page, session, sample.selector);
    assert.deepEqual(
      reloaded.stylesheets,
      before.stylesheets,
      `${sample.name}: reload changed CSS counts`,
    );
    await page.evaluate(async () => {
      const channel = globalThis.__STORYBOOK_ADDONS_CHANNEL__;
      if (!channel) throw new Error('Storybook preview channel is unavailable');
      for (let render = 0; render < 3; render++) {
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Storybook rerender timed out')), 5000);
          channel.once('storyRendered', () => {
            clearTimeout(timeout);
            resolve();
          });
          channel.emit('forceReRender');
        });
      }
    });
    const rerendered = await inspect(page, session, sample.selector);
    assert.deepEqual(
      rerendered.stylesheets,
      before.stylesheets,
      `${sample.name}: repeated renders accumulated CSS`,
    );
    results.push({ ...sample, ...before, stableAfterReload: true, stableAfterRerenders: 3 });
  }
  const report = {
    createdAt: new Date().toISOString(),
    baseUrl,
    note: 'CDP response time is diagnostic only; authored declarations include matching inherited rules, even when overridden.',
    results,
    budgets,
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.table(
    results.map(({ name, stylesheets, matched }) => ({
      component: name,
      sheets: stylesheets.topLevelSheets,
      rules: stylesheets.rules,
      inheritedRules: matched.inheritedRules,
      inheritedVariables: matched.inherited.customProperties,
      matchedBytes: matched.payloadBytes,
      matchedMs: matched.elapsedMs,
    })),
  );
  console.log(`Style pressure report: ${output}`);
  if (args.includes('--check')) {
    for (const { name, stylesheets, matched } of results) {
      assert.equal(stylesheets.unreadable, 0, `${name}: cannot measure every stylesheet`);
      assert.ok(
        stylesheets.topLevelSheets <= budgets.stylesheets,
        `${name}: stylesheet count budget exceeded`,
      );
      assert.ok(stylesheets.rules <= budgets.rules, `${name}: CSS rule budget exceeded`);
      assert.ok(
        matched.inheritedRules <= budgets.inheritedRules,
        `${name}: inherited rule budget exceeded`,
      );
      assert.ok(
        matched.inherited.customProperties <= budgets.inheritedVariables,
        `${name}: inherited variable budget exceeded`,
      );
      assert.ok(
        matched.payloadBytes <= budgets.matchedBytes,
        `${name}: DevTools payload budget exceeded`,
      );
    }
  }
} finally {
  await browser.close();
}
