import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { createIdResolver, type Environment, type Plugin, type ViteDevServer } from 'vite';
import { platformModuleName } from '../index';
import { isProjectFile } from '../internal/project-discovery';
import { type ActiveProject, openProject } from '../internal/project-session';
import { type SourcePaths, sourcePaths } from './internal/entries';
import { createRuntime, type SamblUiOptions } from './internal/runtime';

export type { SamblUiOptions };

const virtualId = 'virtual:sambl-ui-config';
const resolvedId = `\0${virtualId}`;
const stylesheetId = `${virtualId}/styles.css`;
const resolvedStylesheetId = `\0${stylesheetId}`;
const pluginName = 'sambl:ui-config';

type Cached = { project: ActiveProject; runtime: ReturnType<typeof createRuntime> };

/** Select one platform at build time and update its virtual config during development. */
export function samblUi(options: SamblUiOptions = {}): Plugin {
  const runtimes = new WeakMap<Environment, Cached>();
  let session: Awaited<ReturnType<typeof openProject>>;
  let paths: SourcePaths;
  let watcher: ViteDevServer['watcher'] | undefined;
  let resolveSource: ReturnType<typeof createIdResolver>;
  const watched = new Set<string>();
  const openedPages = new Set<string>();
  function invalidateVirtualModules(server: ViteDevServer) {
    let hadLoadedModule = false;
    for (const env of Object.values(server.environments)) {
      runtimes.delete(env);
      for (const id of [resolvedId, resolvedStylesheetId]) {
        const module = env.moduleGraph.getModuleById(id);
        if (!module) continue;
        hadLoadedModule = true;
        env.moduleGraph.invalidateModule(module);
      }
    }
    return hadLoadedModule;
  }
  async function syncWatchedProject(server: ViteDevServer) {
    const previous = session.current;
    await session.sync();
    server.watcher.add(session.current.paths.inputs);
    if (session.current !== previous && invalidateVirtualModules(server))
      server.ws.send({ type: 'full-reload' });
  }
  function watchLinks(files: string[]) {
    if (!watcher) return;
    for (const file of files) {
      if (
        watched.has(file) ||
        file.startsWith(`${paths.root}${sep}`) ||
        file.includes(`${sep}node_modules${sep}`)
      )
        continue;
      watched.add(file);
      watcher.add(file);
    }
  }

  return {
    name: pluginName,
    enforce: 'pre',
    config() {
      return {
        optimizeDeps: { exclude: ['@sambl/ui-config'] },
        ssr: { noExternal: ['@sambl/ui-config'] },
      };
    },
    async configResolved(config) {
      if (config.plugins.filter((plugin) => plugin.name === pluginName).length > 1)
        throw new Error('Register samblUi() once and select a single platform.');
      paths = sourcePaths(config);
      // Resolve original package sources before Vite optimizes them into .vite/deps.
      resolveSource = createIdResolver(config, { scan: true, noExternal: true });
      // Vite awaits configResolved before buildStart, even when no page imports the config yet.
      session = await openProject(paths.root, { ...options, ignored: paths.ignored });
    },
    buildStart() {
      if (this.environment.mode !== 'build') return;
      runtimes.delete(this.environment);
      for (const input of session.current.paths.inputs) this.addWatchFile(input);
    },
    async configureServer(server) {
      watcher = server.watcher;
      watched.clear();
      openedPages.clear();
      watcher.add(session.current.paths.inputs);
      if (options.scan) watcher.add(resolve(paths.root, options.scan));
      // Vite can return the dev server before Chokidar finishes its initial scan.
      // Recheck discovery once it is watching so files created meanwhile are not lost.
      watcher.once('ready', () => {
        void syncWatchedProject(server).catch((error: unknown) =>
          server.config.logger.error(
            error instanceof Error ? (error.stack ?? error.message) : String(error),
          ),
        );
      });
      // The watcher can also become ready while Vite initializes other plugins.
      await syncWatchedProject(server);
    },
    transformIndexHtml: {
      order: 'pre',
      handler(_html, { filename, server }) {
        if (!server || options.scan !== undefined || !/\.html?$/i.test(filename)) return;
        const file = resolve(filename);
        if (
          openedPages.has(file) ||
          !isProjectFile(paths.root, file, paths.ignored) ||
          !existsSync(file)
        )
          return;
        // Add only served pages, before Vite starts warming their module scripts.
        openedPages.add(file);
        invalidateVirtualModules(server);
      },
    },
    // Runs before hotUpdate and even when HMR is disabled or the virtual module is still unused.
    async watchChange(id, { event }) {
      const changed = session.change(id, event);
      if (!changed) return;
      await changed;
      watcher?.add(session.current.paths.inputs);
    },
    resolveId(id) {
      if (id === stylesheetId) return resolvedStylesheetId;
      const mode = session.current.compiled.metadata.platform?.mode ?? options.platform ?? 'web';
      const entry = `@sambl/ui-config/${platformModuleName(mode)}`;
      if (id === virtualId || id === entry) return resolvedId;
      if (/^@sambl\/ui-config\/(?!cli$|vite$|next$|platforms$)[^/?#]+$/.test(id)) {
        throw new Error(`samblUi() is configured for ${entry}. Cannot also import ${id}.`);
      }
    },
    async load(id) {
      if (id !== resolvedId && id !== resolvedStylesheetId) return;
      const env = this.environment;
      const project = session.current;
      const cached = runtimes.get(env);
      const runtime =
        cached?.project === project
          ? cached.runtime
          : createRuntime(
              project,
              options,
              {
                ...sourcePaths(env.config, env.mode === 'dev' ? openedPages : undefined),
                resolveGlobAlias: (request, importer) =>
                  resolveSource(env, request, importer, true),
              },
              async (request, importer) => {
                const file = await resolveSource(env, request, importer);
                if (file) return file;
                const result = await this.resolve(request, importer);
                return result?.external ? undefined : result?.id;
              },
            );
      runtimes.set(env, { project, runtime });
      try {
        const active = await runtime;
        if (env.mode === 'build') {
          for (const file of [...project.paths.inputs, ...active.files()]) this.addWatchFile(file);
        } else watchLinks(active.files());
        if (id === resolvedStylesheetId) return active.cssSource();
        return active.moduleSource(options.stylesheet !== 'inline');
      } catch (error) {
        runtimes.delete(env);
        throw error;
      }
    },
    async hotUpdate({ file, type, read, modules }) {
      const env = this.environment;
      const module = env.moduleGraph.getModuleById(resolvedId);
      const stylesheet = env.moduleGraph.getModuleById(resolvedStylesheetId);
      const cached = runtimes.get(env);
      if (!cached || (!module && !stylesheet)) return;
      if (cached.project === session.current) {
        const path = resolve(file);
        const runtime = await cached.runtime;
        if (!runtime.matches(path)) return;
        const update = await runtime.update(
          path,
          type === 'delete' ? undefined : await read(),
          async (request, importer) =>
            (await resolveSource(env, request, importer)) ??
            (await env.pluginContainer.resolveId(request, importer))?.id,
        );
        // Chokidar drops a file watch after unlink. Re-arm direct links that remain
        // in the source graph so a recreated file produces another add event.
        if (type === 'delete') watched.delete(path);
        watchLinks(runtime.files());
        if (!update) return;
      }
      // Keep normal HMR for the application's own modules and let Vite find the boundaries.
      return [
        ...new Set([...modules, ...(module ? [module] : []), ...(stylesheet ? [stylesheet] : [])]),
      ];
    },
  };
}
