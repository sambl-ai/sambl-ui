import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { samblUi } from '@sambl/ui-config/vite';
import { build } from 'vite';

export async function verifyViteWatchBuild(project, button, contract) {
  const output = join(project, 'watch-dist');
  const watcher = await build({
    configFile: false,
    root: project,
    logLevel: 'error',
    plugins: [samblUi({ contract: 'project.json', tokens: ['colors:palette.brand.400'] })],
    build: {
      watch: {},
      outDir: output,
      rollupOptions: {
        input: button,
        external: ['react', 'react-dom', 'react/jsx-runtime', /^@ark-ui\/react(?:\/.*)?$/],
      },
    },
  });
  function waitForEnd() {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        watcher.off('event', handle);
        reject(new Error('Timed out waiting for Vite watch build'));
      }, 12_000);
      function handle(event) {
        if (event.code !== 'END' && event.code !== 'ERROR') return;
        clearTimeout(timeout);
        watcher.off('event', handle);
        if (event.code === 'ERROR') reject(event.error);
        else resolve();
      }
      watcher.on('event', handle);
    });
  }

  async function readCss() {
    const files = (await readdir(output, { recursive: true })).filter((file) =>
      file.endsWith('.css'),
    );
    return (await Promise.all(files.map((file) => readFile(join(output, file), 'utf8')))).join(
      '\n',
    );
  }

  try {
    await waitForEnd();
    assert.match(await readCss(), /#123456/i);
    const rebuilding = waitForEnd();
    contract.core.palette.brand['400'].value.values.light = '#654321';
    await writeFile(join(project, 'project.json'), JSON.stringify(contract));
    await rebuilding;
    assert.match(await readCss(), /#654321/i);
    assert.doesNotMatch(await readCss(), /#123456/i);
    assert.match(await readCss(), /\.button__root--size_400/);
    const app = await readFile(button, 'utf8');
    const reselecting = waitForEnd();
    await writeFile(button, app.replace('"size":"400"', '"size":"500"'));
    await reselecting;
    assert.match(await readCss(), /\.button__root--size_500/);
    assert.doesNotMatch(await readCss(), /\.button__root--size_400/);
  } finally {
    await watcher.close();
  }
}
