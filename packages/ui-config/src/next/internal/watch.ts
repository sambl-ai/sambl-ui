import { once } from 'node:events';
import { sep } from 'node:path';
import { isProjectFile } from '../../internal/project-discovery';
import { isMarkdown, isSource } from '../../internal/source-paths';
import type { prepareNext } from './generate';

type Project = Awaited<ReturnType<typeof prepareNext>>;
const watchable = (file: string) => isSource(file) || isMarkdown(file) || /\.json$/i.test(file);
const active = new Map<string, () => Promise<void>>();

export async function stopWatching(root: string) {
  const close = active.get(root);
  active.delete(root);
  await close?.();
}

/** Next can load its config more than once. Retire stale listeners before starting a new session. */
export async function watchDevelopment(root: string, project: Project) {
  const { watch } = await import('chokidar');
  const inside = (file: string) => isProjectFile(root, file, project.ignored);
  function linked() {
    return new Set(
      project.files().filter((file) => !inside(file) && !file.includes(`${sep}node_modules${sep}`)),
    );
  }
  let external = linked();
  const watcher = watch([root, ...external], {
    persistent: false,
    followSymlinks: false,
    ignoreInitial: true,
    ignored: (file, stats) =>
      !external.has(file) && (!inside(file) || (stats?.isFile() === true && !watchable(file))),
  });
  let pending = Promise.resolve();
  let stopped = false;
  const report = (error: unknown) => console.error('[sambl:next]', error);

  watcher.on('error', report);
  watcher.on('all', (event, file) => {
    if (event !== 'add' && event !== 'change' && event !== 'unlink') return;
    if (!watchable(file)) return;
    const change = event === 'change' ? 'update' : event === 'add' ? 'create' : 'delete';
    pending = pending
      .then(async () => {
        if (stopped) return;
        await project.change(file, change);
        if (stopped) return;
        const previous = external;
        external = linked();
        const removed = [...previous].filter((path) => !external.has(path));
        const added = [...external].filter((path) => !previous.has(path));
        if (removed.length) watcher.unwatch(removed);
        if (added.length) watcher.add(added);
      })
      .catch(report);
  });

  active.set(root, async () => {
    stopped = true;
    await watcher.close();
    await pending;
  });
  try {
    await once(watcher, 'ready');
  } catch (error) {
    await stopWatching(root);
    throw error;
  }
}
