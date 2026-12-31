import assert from 'node:assert/strict';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { samblUi } from '@sambl/ui-config/vite';
import { build, createServer } from 'vite';

const page = (name) => `import { ${name} } from '@sambl/ui';
export const view = <${name}.Root />;`;
const app = `import config from '@sambl/ui-config/web';
import { Button } from '@sambl/ui';
export const widgets = import.meta.glob(['@widgets/*.tsx', '!@widgets/*.stories.tsx']);
export const save = <Button.Root size="400">Save</Button.Root>;
console.log(save, config, widgets);`;
const linked = `${app}
export const route = () => import('@pages/lazy');`;

async function fixture(root) {
  const src = join(root, 'src');
  const pages = join(src, 'pages');
  const widgets = join(src, 'widgets');
  for (const directory of [
    pages,
    widgets,
    join(src, 'docs'),
    join(root, 'about'),
    join(root, 'docs'),
  ]) {
    await mkdir(directory, { recursive: true });
  }
  const entry = join(root, 'index.html');
  const main = join(src, 'main.tsx');
  const second = join(src, 'second.tsx');
  const widget = join(widgets, 'new.tsx');
  await writeFile(
    entry,
    `<!-- <script type="module" src="/src/unused.tsx"></script> -->
    <script type="module" src="/src/main.tsx"></script>`,
  );
  await writeFile(
    join(root, 'about/index.html'),
    '<script type="module" src="../src/second.tsx"></script>',
  );
  await writeFile(
    join(root, 'docs/index.html'),
    '<script type="module" src="../src/docs/example.tsx"></script>',
  );
  await writeFile(main, linked);
  await writeFile(second, `import '@sambl/ui-config/web';\n${page('Slider')}`);
  await writeFile(join(pages, 'lazy.tsx'), page('Checkbox'));
  // Any one of these files would select the entire library if scanned as an entry.
  for (const file of [
    'unused.tsx',
    'main.test.tsx',
    'main.spec.ts',
    'widgets/Foo.stories.tsx',
    'docs/example.tsx',
  ]) {
    await writeFile(join(src, file), "export * from '@sambl/ui';");
  }
  return { entry, main, second, widget, pages };
}

function checkInitial(css) {
  assert.match(css, /\.button__root--size_400/);
  assert.match(css, /\.checkbox__root/);
  assert.doesNotMatch(css, /\.button__root--size_700|\.slider__root|\.input__root/);
}

async function visit(server, path, script) {
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== 'string');
  const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
    headers: { Accept: 'text/html' },
  });
  assert.equal(response.status, 200);
  assert.ok((await response.text()).includes(script), `Missing ${script} on ${path}`);
}

export async function verifyReachableRecipes(parent, waitForClientRecipe) {
  const root = join(parent, 'reachable');
  const { entry, main, second, widget, pages } = await fixture(root);
  const options = {
    root,
    configFile: false,
    logLevel: 'error',
    resolve: { alias: { '@pages': pages, '@widgets': join(root, 'src/widgets') } },
  };
  const server = await createServer({
    ...options,
    plugins: [samblUi()],
    server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    await server.listen();
    await visit(server, '/index.html', 'main.tsx');
    checkInitial(await waitForClientRecipe(server, 'button', true));
    await writeFile(main, app);
    await waitForClientRecipe(server, 'checkbox', false);
    await writeFile(main, linked);
    await waitForClientRecipe(server, 'checkbox', true);
    await writeFile(widget, page('Slider'));
    await waitForClientRecipe(server, 'slider', true);
    await rm(widget);
    await waitForClientRecipe(server, 'slider', false);
    const recipes = async () =>
      (await server.ssrLoadModule('virtual:sambl-ui-config')).config.recipeDefinitions;
    assert.ok(!(await recipes()).slider);
    await visit(server, '/about/index.html', 'second.tsx');
    const aboutCss = await waitForClientRecipe(server, 'slider', true);
    assert.match(aboutCss, /\.button__root--size_400/);
    assert.doesNotMatch(aboutCss, /\.input__root/);
    assert.ok((await recipes()).slider);
    await visit(server, '/index.html', 'main.tsx');
    await waitForClientRecipe(server, 'slider', true);
  } finally {
    await server.close();
  }

  async function cssFor(input) {
    const result = await build({
      ...options,
      plugins: [samblUi()],
      build: {
        write: false,
        rolldownOptions: {
          input,
          preserveEntrySignatures: 'strict',
          external: ['react', 'react/jsx-runtime', '@sambl/ui'],
        },
      },
    });
    return result.output
      .filter((file) => file.fileName.endsWith('.css'))
      .map((file) => file.source)
      .join('\n');
  }
  checkInitial(await cssFor());
  const multi = await cssFor({ app: entry, second });
  assert.match(multi, /\.slider__root/);
  assert.match(multi, /\.checkbox__root/);
  assert.doesNotMatch(multi, /\.input__root/);
  await verifySsrEntry(options, root);
}

async function verifySsrEntry(options, root) {
  const ssr = join(root, 'src/server.ts');
  await writeFile(
    ssr,
    "export {default as config} from '@sambl/ui-config/web'; export * from './second';",
  );
  const result = await build({
    ...options,
    plugins: [samblUi({ stylesheet: 'inline' })],
    build: {
      ssr,
      write: false,
      minify: false,
      rolldownOptions: { external: ['@sambl/ui', 'react/jsx-runtime'] },
    },
  });
  const js = result.output
    .filter((file) => file.type === 'chunk')
    .map((file) => file.code)
    .join('\n');
  assert.match(js, /\.slider__root/);
  assert.doesNotMatch(js, /\.checkbox__root|\.button__root/);
}
