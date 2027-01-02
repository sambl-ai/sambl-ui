import { useEffect, useSyncExternalStore } from 'react';

export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun';
export const packageManagers: readonly PackageManager[] = ['pnpm', 'npm', 'yarn', 'bun'];
let selected: PackageManager = 'pnpm';
const subscribers = new Set<() => void>();
const storageKey = 'sambl-docs-package-manager';

function subscribe(callback: () => void) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}
function current() {
  return selected;
}
function serverDefault(): PackageManager {
  return 'pnpm';
}
function update(next: PackageManager) {
  if (selected === next) return;
  selected = next;
  for (const callback of subscribers) callback();
}
export function selectPackageManager(next: PackageManager) {
  update(next);
  try {
    window.localStorage.setItem(storageKey, next);
  } catch {
    // The tabs remain usable when browser storage is unavailable.
  }
}
export function usePackageManager() {
  const value = useSyncExternalStore(subscribe, current, serverDefault);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (packageManagers.includes(saved as PackageManager)) update(saved as PackageManager);
    } catch {
      // Keep the documented pnpm default.
    }
  }, []);
  return value;
}

export function isShellCommand(source: string) {
  return /^(?:pnpm|npm|npx|yarn|bun|bunx|cd)\s/.test(source.trimStart());
}

function createCommand(rest: string, manager: Exclude<PackageManager, 'pnpm'>) {
  const launcher = ['create @sambl/app', 'dlx @sambl/create-app@latest'].find(
    (prefix) => rest === prefix || rest.startsWith(`${prefix} `),
  );
  if (!launcher) return;
  const latest = launcher.startsWith('dlx');
  const run = { npm: 'npx', bun: 'bunx', yarn: 'yarn dlx' }[manager];
  const invocation =
    manager === 'yarn' && !latest
      ? 'yarn create @sambl/app'
      : `${run} @sambl/create-app${latest ? '@latest' : ''}`;
  const args = rest.slice(launcher.length).trim();
  if (['--help', '-h', '--version', '-v'].includes(args)) return `${invocation} ${args}`;
  const withManager = args.includes('--package-manager ')
    ? args.replace('--package-manager pnpm', `--package-manager ${manager}`)
    : `${args} --package-manager ${manager}`.trimStart();
  return `${invocation} ${withManager}`;
}

function command(line: string, manager: PackageManager) {
  if (manager === 'pnpm' || !line.startsWith('pnpm ')) return line;
  const rest = line.slice(5);
  if (rest.startsWith('add ')) {
    return `${manager === 'npm' ? 'npm install' : `${manager} add`}${rest.slice(3)}`;
  }
  const create = createCommand(rest, manager);
  if (create) return create;
  const first = rest.split(' ')[0];
  if (first === 'exec' || first.startsWith('sambl-') || first === 'tsc' || first === 'playwright') {
    const binary = rest.replace(/^exec /, '');
    return `${manager === 'npm' ? 'npx' : manager} ${binary}`;
  }
  if (manager === 'npm' && first !== 'test' && first !== 'start') return `npm run ${rest}`;
  if (manager === 'bun' && (first === 'build' || first === 'test')) return `bun run ${rest}`;
  return `${manager} ${rest}`;
}

export function managerCommand(source: string, manager: PackageManager) {
  return source
    .split('\n')
    .map((line) =>
      line
        .split(' && ')
        .map((part) => command(part, manager))
        .join(' && '),
    )
    .join('\n');
}
