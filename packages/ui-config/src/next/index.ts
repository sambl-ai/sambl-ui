import { resolve } from 'node:path';
import type { SamblNextOptions } from './internal/generate';
import { stopWatching, watchDevelopment } from './internal/watch';

export type { SamblNextOptions };

type NextFactory<T extends object, Context> = (phase: string, context: Context) => T | Promise<T>;
type Wrapped<T extends object, Context = unknown> = (phase: string, context: Context) => Promise<T>;

/** Wrap next.config for both bundlers. Serving a production build requires no source files. */
export function withSamblUi<T extends object, Context = unknown>(
  config: NextFactory<T, Context>,
  options?: SamblNextOptions,
): Wrapped<T, Context>;
export function withSamblUi<T extends object = object>(
  config?: T,
  options?: SamblNextOptions,
): Wrapped<T>;
export function withSamblUi<T extends object, Context>(
  config?: T | NextFactory<T, Context>,
  options: SamblNextOptions = {},
) {
  return async (phase: string, context: Context) => {
    const next =
      typeof config === 'function'
        ? await (config as NextFactory<T, Context>)(phase, context)
        : (config ?? {});
    const root = resolve(options.root ?? process.cwd());
    await stopWatching(root);
    const development = phase === 'phase-development-server';
    if (development || phase === 'phase-production-build') {
      const { prepareNext } = await import('./internal/generate');
      const project = await prepareNext(root, next, options);
      if (development) await watchDevelopment(root, project);
    }
    return next;
  };
}
