import { readFile } from 'node:fs/promises';
import type { UiRuntimeConfig } from '../types';
import { createPackageFilter } from './package-sources';
import { createUiUsageCollector } from './scan-usage';
import { type SourceImports, sourceImports } from './source-imports';
import {
  fallbackCandidate,
  fallbackSources,
  globSources,
  isMarkdown,
  isSource,
  linkedSource,
  type ResolveSource,
} from './source-paths';

export type { ResolveSource };

type Options = {
  /** Select conventional application sources only when no concrete entries are available. */
  fallback?: boolean;
  markdown?: (file: string, source: string) => Promise<string>;
  htmlModule?: (source: string) => string;
  resolveGlobAlias?: ResolveSource;
};

async function readSource(file: string) {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
}

/** Parse only reachable files. Preserve each file's edges so HMR can prune entire subtrees. */
export async function createSourceIndex(
  root: string,
  ignored: readonly string[],
  config: UiRuntimeConfig,
  resolver: ResolveSource,
  entries: readonly string[],
  options: Options = {},
) {
  const keepPackage = createPackageFilter();
  const roots = new Set(entries);
  const fallback = !roots.size && options.fallback;
  const graph = new Map<string, Set<string>>();
  const imports = new Map<string, SourceImports>();
  const dynamic = new Set<string>();
  const collector = createUiUsageCollector(config, (file, ast) =>
    imports.set(file, sourceImports(ast)),
  );

  async function resolveLinks(file: string, resolveId: ResolveSource) {
    const links = new Set<string>();
    const dependencies = imports.get(file);
    dynamic.delete(file);
    graph.set(file, links);
    if (!dependencies) return;
    for (const request of dependencies.requests) {
      const id = await resolveId(request, file);
      if (!id) dynamic.add(file);
      const target = linkedSource(id, ignored, Boolean(options.markdown));
      if (target && (await keepPackage(target))) links.add(target);
    }
    for (const patterns of dependencies.globs) {
      dynamic.add(file);
      for await (const id of globSources(root, file, patterns, options.resolveGlobAlias)) {
        const target = linkedSource(id, ignored, Boolean(options.markdown));
        if (target) links.add(target);
      }
    }
  }

  async function index(file: string, source: string | undefined, resolveId: ResolveSource) {
    imports.delete(file);
    const html = source !== undefined && /\.html?$/i.test(file) && options.htmlModule;
    if (source !== undefined && options.markdown && isMarkdown(file)) {
      collector.update(file, await options.markdown(file, source));
    } else {
      collector.update(file, html ? html(source) : source);
    }
    await resolveLinks(file, resolveId);
  }

  async function syncLinks(resolveId: ResolveSource) {
    const reachable = new Set(roots);
    for (const file of reachable) {
      if (!graph.has(file)) await index(file, await readSource(file), resolveId);
      for (const target of graph.get(file) ?? []) reachable.add(target);
    }
    for (const file of graph.keys()) {
      if (reachable.has(file)) continue;
      graph.delete(file);
      imports.delete(file);
      dynamic.delete(file);
      collector.update(file, undefined);
    }
  }

  if (fallback) {
    for await (const file of fallbackSources(root, ignored)) roots.add(file);
  }
  await syncLinks(resolver);

  return {
    files: () => [...graph.keys()],
    matches: (file: string) =>
      graph.has(file) ||
      (isSource(file) &&
        (dynamic.size > 0 || !!(fallback && fallbackCandidate(root, file, ignored)))),
    usage: collector.usage,
    async update(file: string, source: string | undefined, resolveId: ResolveSource = resolver) {
      if (fallback && isSource(file) && fallbackCandidate(root, file, ignored)) {
        if (source === undefined) roots.delete(file);
        else roots.add(file);
      }
      // Re-evaluate glob membership and previously unresolved paths on file creation/removal.
      // Existing direct edges retain a missing path so a subsequent create can restore it.
      if (!graph.has(file) || source === undefined) {
        for (const owner of [...dynamic]) {
          if (owner !== file) await resolveLinks(owner, resolveId);
        }
      }
      if (graph.has(file) || roots.has(file)) await index(file, source, resolveId);
      await syncLinks(resolveId);
    },
  };
}
