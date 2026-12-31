import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const storybookRoot = fileURLToPath(new URL('../../../apps/ui-storybook/', import.meta.url));
const requireFromUiDocs = createRequire(join(storybookRoot, 'package.json'));
const { createServer } = await import(pathToFileURL(requireFromUiDocs.resolve('vite')).href);
const { samblUi } = await import(
  pathToFileURL(requireFromUiDocs.resolve('@sambl/ui-config/vite')).href
);
const { default: AxeBuilder } = requireFromUiDocs('@axe-core/playwright');
const { chromium } = requireFromUiDocs('@playwright/test');
const temporaryRoot = await mkdtemp(join(tmpdir(), 'sambl-ui-code-browser-'));

const availablePort = async () => {
  const probe = createTcpServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const address = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  if (!address || typeof address === 'string') throw new Error('No available local TCP port.');
  return address.port;
};

const generate = (name, extra = []) => {
  const raw = execFileSync(
    'node',
    [join(packageRoot, 'dist/ui-code-cli.js'), 'code', name, ...extra, '--json'],
    {
      cwd: packageRoot,
      encoding: 'utf8',
    },
  );
  const result = JSON.parse(raw);
  if (!result.ok)
    throw new Error(`Could not generate ${name}: ${JSON.stringify(result.diagnostics)}`);
  const separator = result.data.code.indexOf('\n\n');
  const imports = result.data.code.slice(0, separator);
  const expression = result.data.code
    .slice(separator + 2)
    .trim()
    .replace(/;$/, '');
  return { imports, expression };
};

let server;
let browser;
try {
  await symlink(join(storybookRoot, 'node_modules'), join(temporaryRoot, 'node_modules'));
  await copyFile(join(storybookRoot, 'src/storybook.css'), join(temporaryRoot, 'storybook.css'));
  const accordion = generate('accordion');
  const vector = generate('shape', ['--part-prop', 'Vector.shape=circle']);
  const input = generate('input', ['--size', '500', '--part', 'AddonStart', '--part', 'AddonEnd']);
  await writeFile(
    join(temporaryRoot, 'index.html'),
    '<!doctype html><html lang="en"><head><title>Sambl examples</title></head><body><main class="story-canvas" id="app"></main><script type="module" src="/main.tsx"></script></body></html>',
  );
  await writeFile(
    join(temporaryRoot, 'main.tsx'),
    `import React from 'react';import './storybook.css';import {SamblProvider, Button as ResponsiveButton} from '@sambl/ui';import config from '@sambl/ui-config/web';\nimport { createRoot } from 'react-dom/client';\n${accordion.imports}\n${input.imports}\n${vector.imports}\nconst AccordionExample = () => (${accordion.expression});\nconst InputExample = () => (${input.expression});\nconst app=document.getElementById('app');if(!app)throw new Error('Missing example mount');createRoot(app).render(<SamblProvider config={config}><h1>Sambl examples</h1><AccordionExample /><InputExample />{(${vector.expression})}
    <ResponsiveButton.Root data-testid="responsive"
      size={{ base: '400', md: '700' }}
      variant={{ base: 'secondary', md: 'primary' }}
      intent={{ base: 'neutral', md: 'brand' }}>Save</ResponsiveButton.Root>
    </SamblProvider>);`,
  );
  server = await createServer({
    root: temporaryRoot,
    configFile: false,
    plugins: [samblUi({ scan: 'main.tsx' })],
    server: { host: '127.0.0.1', port: await availablePort(), strictPort: true },
  });
  await server.listen();
  browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const address = server.resolvedUrls?.local[0];
  if (!address) throw new Error('Vite did not expose a local URL.');
  await page.goto(address);
  const trigger = page.getByRole('button', { name: /Where do component styles/ });
  await trigger.waitFor();
  const appearance = async (width) => {
    await page.setViewportSize({ width, height: 800 });
    return page.getByTestId('responsive').evaluate((button) => ({
      height: button.getBoundingClientRect().height,
      background: getComputedStyle(button).backgroundColor,
    }));
  };
  const compact = await appearance(599);
  const wide = await appearance(600);
  if (
    !(compact.height > 0 && wide.height > compact.height && wide.background !== compact.background)
  )
    throw new Error(`Missing responsive button CSS: ${JSON.stringify({ compact, wide })}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  const visible = await page
    .locator('[data-sambl-shape-vector="circle"]')
    .evaluate(
      (el) =>
        el.getBoundingClientRect().width > 0 &&
        el.getBoundingClientRect().height > 0 &&
        getComputedStyle(el).maskImage !== 'none' &&
        getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)',
    );
  if (!visible) throw new Error('Shape.Vector must have a visible mask, size and fill.');
  for (const [action, expected] of [
    ['click', 'true'],
    ['click', 'false'],
    ['Enter', 'true'],
    ['Enter', 'false'],
    ['Space', 'true'],
    ['Space', 'false'],
  ]) {
    if (action === 'click') await trigger.click();
    else {
      await trigger.focus();
      await page.keyboard.press(action);
    }
    await page.waitForFunction(
      ([value]) =>
        document.querySelector('button[aria-expanded]')?.getAttribute('aria-expanded') === value,
      [expected],
    );
  }
  const order = await page.locator('input[aria-label="Amount"]').evaluate((control) => {
    const root = control.closest('[data-sambl-root="input"]');
    if (!root) throw new Error('Missing generated Input root.');
    return [...root.children].map((child) =>
      child === control ? 'Control' : child.textContent?.trim(),
    );
  });
  if (order.join(',') !== '$,Control,USD')
    throw new Error(`Generated Input order: ${order.join(',')}`);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((mode) => {
      document.documentElement.dataset.theme = mode;
      document.documentElement.dataset.platform = 'web';
    }, theme);
    const results = await new AxeBuilder({ page }).include('[data-sambl-root="input"]').analyze();
    if (results.violations.length) throw new Error(JSON.stringify(results.violations));
  }
  process.stdout.write('ui-code generated browser interactions passed\n');
} finally {
  await browser?.close();
  await server?.close();
  await rm(temporaryRoot, { recursive: true, force: true });
}
