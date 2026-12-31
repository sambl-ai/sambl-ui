import { resolve } from 'node:path';
import {
  compileProject,
  isProjectInput,
  type ProjectOptions,
  type ProjectPaths,
  resolveProject,
  writeProjectTypes,
} from './project';

export type ActiveProject = Awaited<ReturnType<typeof prepareProject>>;

async function prepareProject(paths: ProjectPaths, options: ProjectOptions) {
  const compiled = await compileProject(paths, options);
  await writeProjectTypes(paths, compiled);
  return { paths, compiled };
}

/** The client and SSR share one compilation. A source edit never triggers a new typegen. */
export async function openProject(root: string, options: ProjectOptions) {
  const discover = () => resolveProject(root, options);
  let active = await prepareProject(await discover(), options);
  let pending = Promise.resolve();

  async function refresh(file: string | undefined, update: boolean) {
    const current = active.paths;
    const known = file !== undefined && current.inputs.includes(file);
    // A half-written custom JSON file must report an error instead of selecting the starter kit.
    const paths = known && update ? current : await discover();
    if (!known && paths.contract === current.contract && paths.config === current.config) return;
    active = await prepareProject(paths, options);
  }

  return {
    get current() {
      return active;
    },
    sync() {
      // A JSON file created during the watcher's initial scan may have no add event.
      const next = pending.then(() => refresh(undefined, false));
      pending = next.catch(() => undefined);
      return next;
    },
    change(id: string, event: 'create' | 'update' | 'delete') {
      const file = resolve(id);
      if (!active.paths.inputs.includes(file) && !isProjectInput(root, file, options.ignored))
        return;
      // Save events can overlap. Only successful compilations replace the active project.
      const next = pending.then(() => refresh(file, event === 'update'));
      pending = next.catch(() => undefined);
      return next;
    },
  };
}
