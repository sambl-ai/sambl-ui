import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import type { Source } from './src/reference-source';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function existsIn(root: string, path: string): boolean {
  const directory = resolve(root);
  const file = resolve(directory, path);
  return file.startsWith(`${directory}${sep}`) && existsSync(file);
}

function redirectCanonical(requestUrl: string, response: import('node:http').ServerResponse) {
  const url = new URL(requestUrl, 'http://localhost');
  const canonical =
    url.pathname === '/index.html'
      ? '/'
      : url.pathname !== '/' && url.pathname.endsWith('/')
        ? url.pathname.slice(0, -1)
        : undefined;
  if (!canonical) return false;
  response.writeHead(308, { Location: `${canonical}${url.search}`, 'Cache-Control': 'no-store' });
  response.end();
  return true;
}

function usesViteMiddleware(server: ViteDevServer, pathname: string): boolean {
  return (
    pathname === '/preview' ||
    pathname === '/preview.html' ||
    existsIn(server.config.publicDir, pathname.slice(1)) ||
    ['/src/', '/node_modules/', '/assets/', '/@', '/__'].some((prefix) =>
      pathname.startsWith(prefix),
    )
  );
}

function documentHtml(
  template: string,
  path: string,
  page: { title: string; description: string; styles: string; markup: string } | undefined,
): string {
  if (!page)
    return template
      .replace(
        '<title>Sambl UI Docs</title>',
        '<meta name="robots" content="noindex"><title>Page not found · Sambl UI Docs</title>',
      )
      .replace('<script type="module" src="/src/main.tsx"></script>', '')
      .replace(
        '<div id="root"></div>',
        '<main><h1>Page not found</h1><p>The requested page is missing from Sambl UI Docs.</p><a href="/">Return to Sambl UI</a></main>',
      );
  const head = `<title>${escapeHtml(page.title)}</title>\n<meta name="description" content="${escapeHtml(page.description)}">`;
  return template
    .replace('<title>Sambl UI Docs</title>', () => head)
    .replace('</head>', () => `${page.styles}</head>`)
    .replace(
      '<div id="root"></div>',
      () => `<div id="root" data-path="${escapeHtml(path)}">${page.markup}</div>`,
    );
}

function redirectKnownHtml(
  exists: boolean,
  path: string,
  pathname: string,
  requestUrl: string,
  response: import('node:http').ServerResponse,
): boolean {
  if (!exists || path === pathname) return false;
  const search = new URL(requestUrl, 'http://localhost').search;
  response.writeHead(308, { Location: `${path}${search}`, 'Cache-Control': 'no-store' });
  response.end();
  return true;
}

function sendDocument(
  response: import('node:http').ServerResponse,
  method: string | undefined,
  html: string,
  found: boolean,
) {
  response.writeHead(found ? 200 : 404, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(method === 'HEAD' ? undefined : html);
}

function serverDocuments(): Plugin {
  return {
    name: 'sambl-docs-server-documents',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!['GET', 'HEAD'].includes(request.method ?? '')) return next();
        try {
          const requestUrl = request.url ?? '/';
          if (redirectCanonical(requestUrl, response)) return;
          const pathname = new URL(requestUrl, 'http://localhost').pathname;
          if (usesViteMiddleware(server, pathname)) return next();
          const path = pathname.endsWith('.html') ? pathname.slice(0, -5) : pathname;
          const root = server.config.root;
          const [template, data, reference, module] = await Promise.all([
            readFile(resolve(root, 'index.html'), 'utf8'),
            readFile(resolve(root, 'src/generated/docs.json'), 'utf8'),
            readFile(resolve(root, 'public/reference.json'), 'utf8'),
            server.ssrLoadModule('/src/prerender.tsx'),
          ]);
          const source: Source = {
            ...(JSON.parse(data) as Omit<Source, 'reference'>),
            reference: JSON.parse(reference) as Source['reference'],
          };
          const renderPage = module.renderPage as typeof import('./src/prerender').renderPage;
          const page = await renderPage(source, path);
          if (redirectKnownHtml(Boolean(page), path, pathname, requestUrl, response)) return;
          const html = documentHtml(await server.transformIndexHtml(path, template), path, page);
          sendDocument(response, request.method, html, Boolean(page));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

// After Vite's static middleware has resolved clean URLs, an unknown navigation
// must return the same HTTP status as the production static host.
function staticNotFound(): Plugin {
  return {
    name: 'sambl-docs-404',
    configurePreviewServer(server) {
      const output = resolve(server.config.root, server.config.build.outDir);
      const html = readFileSync(resolve(output, '404.html'));
      server.middlewares.use((request, response, next) => {
        if (!['HEAD', 'GET'].includes(request.method ?? '')) return next();
        try {
          const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
          const canonical = pathname.endsWith('/') && pathname !== '/' ? pathname.slice(0, -1) : '';
          if (
            pathname.endsWith('.html') &&
            !['/index.html', '/preview.html', '/404.html'].includes(pathname) &&
            existsIn(output, pathname.slice(1))
          ) {
            const search = new URL(request.url ?? '/', 'http://localhost').search;
            response.writeHead(308, {
              Location: `${pathname.slice(0, -5)}${search}`,
              'Cache-Control': 'no-store',
            });
            response.end();
            return;
          }
          if (
            pathname === '/index.html' ||
            (canonical && existsIn(output, `${canonical.slice(1)}.html`))
          ) {
            redirectCanonical(request.url ?? '/', response);
            return;
          }
          next();
        } catch (error) {
          next(error);
        }
      });
      return () => {
        server.middlewares.use((request, response, next) => {
          if (!['HEAD', 'GET'].includes(request.method ?? '')) return next();
          const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
          const candidate =
            pathname === '/'
              ? 'index.html'
              : pathname.endsWith('.html')
                ? pathname.slice(1)
                : `${pathname.slice(1)}.html`;
          if (existsIn(output, candidate)) return next();
          response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          response.end(request.method === 'HEAD' ? undefined : html);
        });
      };
    },
  };
}
export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react(), serverDocuments(), staticNotFound()],
  build: { rolldownOptions: { input: ['index.html', 'preview.html'] } },
}));
