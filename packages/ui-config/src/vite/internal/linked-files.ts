import { existsSync, type FSWatcher, watch } from 'node:fs';
import { basename, dirname, sep } from 'node:path';
import type { Environment, ViteDevServer } from 'vite';

/** Vite already watches the app root. Subscribe only to individual external sources. */
export function watchLinkedFiles({ watcher, config }: ViteDevServer) {
  const sources = new Map<Environment, Set<string>>();
  const missing = new Map<string, FSWatcher>();

  function tracked(file: string) {
    for (const files of sources.values()) if (files.has(file)) return true;
    return false;
  }

  function stopWaiting(file: string) {
    missing.get(file)?.close();
    missing.delete(file);
  }

  function waitForFile(file: string) {
    if (missing.has(file)) return;
    // Linux drops the file watch on unlink. Chokidar can miss recreation while
    // asynchronously re-adding a missing path with ignoreInitial enabled.
    const restore = () => {
      if (!missing.has(file) || !existsSync(file)) return;
      stopWaiting(file);
      watcher.add(file);
      watcher.emit('add', file);
    };
    try {
      // A recursive watch on a parent could include the whole monorepo.
      const parent = watch(dirname(file), { persistent: false }, (_, name) => {
        if (!name || name === basename(file)) restore();
      });
      parent.on('error', () => {
        stopWaiting(file);
        watcher.add(file);
      });
      missing.set(file, parent);
    } catch {
      // The directory itself may have been removed. Let Vite watch its ancestors.
      watcher.add(file);
      return;
    }
    // Cover a replacement between the original read and installing the watch.
    restore();
  }

  return {
    tracked,
    update(env: Environment, files: string[], deleted?: string, removed = false) {
      const external = new Set<string>();
      for (const file of files) {
        if (file.startsWith(`${config.root}${sep}`) || file.includes(`${sep}node_modules${sep}`))
          continue;
        external.add(file);
        if (
          file === deleted &&
          removed &&
          config.server.watch !== null &&
          !config.server.watch?.usePolling
        )
          waitForFile(file);
        else if (file === deleted || !tracked(file)) watcher.add(file);
      }
      sources.set(env, external);
      for (const file of missing.keys()) if (!tracked(file)) stopWaiting(file);
    },
    close() {
      for (const file of missing.keys()) stopWaiting(file);
      sources.clear();
    },
  };
}
