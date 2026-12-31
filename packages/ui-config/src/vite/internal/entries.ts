import { existsSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import type { ResolvedConfig } from 'vite';
import { isSource, type ResolveSource } from '../../internal/source-paths';

export type SourcePaths = {
  root: string;
  ignored: string[];
  entries: string[];
  resolveGlobAlias?: ResolveSource;
};

function concreteEntry(root: string, path: string) {
  if (path.includes('\0') || path.startsWith('virtual:')) return;
  const file = path.split(/[?#]/, 1)[0];
  if (!isSource(file) && !/\.html?$/i.test(file)) return;
  for (const candidate of [resolve(root, file), resolve(file)]) {
    if (existsSync(candidate)) return candidate;
  }
}

function configuredEntries({ root, build, resolve: resolution }: ResolvedConfig) {
  const input = build.rolldownOptions.input ?? (build.lib ? build.lib.entry : undefined);
  const paths = typeof input === 'string' ? [input] : Object.values(input ?? {});
  if (typeof build.ssr === 'string') paths.push(build.ssr);
  // TanStack Start exposes the actual app router and start files via aliases behind
  // framework-owned virtual bootstraps. Follow the generated route tree from the router.
  for (const { find, replacement } of resolution.alias) {
    if (typeof find !== 'string' || !isAbsolute(replacement)) continue;
    if (replacement.split(sep).includes('node_modules')) continue;
    if (
      find === '#tanstack-router-entry' ||
      find === '#tanstack-start-entry' ||
      paths.includes(find) ||
      (find === 'virtual:tanstack-start-client-entry' &&
        paths.includes('virtual:tanstack-start-dev-client-entry'))
    ) {
      paths.push(replacement);
    }
  }
  const entries = paths
    .map((path) => concreteEntry(root, path))
    .filter((file): file is string => !!file);
  if (paths.length) return entries;
  const html = resolve(root, 'index.html');
  if (existsSync(html)) return [html];
  for (const stem of ['src/main', 'main']) {
    for (const extension of ['tsx', 'ts', 'jsx', 'js', 'mts', 'mjs']) {
      const file = resolve(root, `${stem}.${extension}`);
      if (existsSync(file)) return [file];
    }
  }
  return [];
}

export function sourcePaths(config: ResolvedConfig, pages: Iterable<string> = []): SourcePaths {
  const { root, build } = config;
  return {
    root,
    entries: [...new Set([...configuredEntries(config), ...pages])],
    ignored: [resolve(root, build.outDir), config.cacheDir, config.publicDir].filter(
      (directory) => directory && directory !== root,
    ),
  };
}

// Model the module scripts Vite starts from, including inline imports and relative HTML URLs.
export function htmlModule(source: string) {
  const scripts: string[] = [];
  const html = source.replace(/<!--[\s\S]*?-->/g, '');
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\stype\s*=\s*(?:"module"|'module'|module(?=\s|$))/i.test(attributes)) continue;
    const src = /\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    if (!src) {
      scripts.push(body);
      continue;
    }
    const path = src[1] ?? src[2] ?? src[3];
    if (!path || /^(?:[a-z]+:|\/\/)/i.test(path)) continue;
    const request = path.startsWith('/') || path.startsWith('.') ? path : `./${path}`;
    scripts.push(`import ${JSON.stringify(request)}`);
  }
  return scripts.join('\n;\n');
}
