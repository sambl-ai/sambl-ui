import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

function escapeHtml(input) {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}
async function prerender(renderPages) {
  const [template, data, reference] = await Promise.all([
    readFile('dist/index.html', 'utf8'),
    readJson('src/generated/docs.json'),
    readJson('public/reference.json'),
  ]);
  const origin = process.env.SAMBL_DOCS_ORIGIN && new URL(process.env.SAMBL_DOCS_ORIGIN).origin;
  const urls = [];
  for await (const { path, markup, styles, title, description } of renderPages({
    ...data,
    reference,
  })) {
    const url = escapeHtml(`${origin ?? ''}${path}`);
    const head = [
      `<title>${escapeHtml(title)}</title>`,
      `<meta name="description" content="${escapeHtml(description)}">`,
      origin ? `<link rel="canonical" href="${url}">` : '',
    ].join('\n');
    const html = template
      .replace('<title>Sambl UI Docs</title>', () => head)
      .replace('</head>', () => `${styles}</head>`)
      .replace(
        '<div id="root"></div>',
        () => `<div id="root" data-path="${escapeHtml(path)}">${markup}</div>`,
      );
    if (!html.includes('data-path=') || !html.includes('name="description"'))
      throw new Error('Missing documentation template marker');
    const target = join('dist', path === '/' ? 'index.html' : `${path}.html`);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, html);
    urls.push(`<url><loc>${url}</loc></url>`);
  }
  await writeFile(
    'dist/404.html',
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Page not found · Sambl UI Docs</title>
<link rel="icon" href="/favicon.svg"><style>body{margin:12vh auto;width:min(90vw,40rem);font:1rem/1.5 system-ui;color:#202020}a{color:#2a6098}</style></head>
<body><main><h1>Page not found</h1><p>The requested page is missing from Sambl UI Docs.</p><a href="/">Return to Sambl UI</a></main></body></html>`,
  );
  if (origin)
    await writeFile(
      'dist/sitemap.xml',
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    );
  console.log(`Pre-rendered ${urls.length} Sambl UI pages.`);
}
const outDir = await mkdtemp(resolve('node_modules/.sambl-ssr-'));
try {
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      ssr: 'src/prerender.tsx',
      outDir,
      copyPublicDir: false,
      rolldownOptions: { output: { entryFileNames: 'prerender.mjs' } },
    },
  });
  const { renderPages } = await import(pathToFileURL(join(outDir, 'prerender.mjs')));
  await prerender(renderPages);
} finally {
  await rm(outDir, { recursive: true, force: true });
}
