import type { PackageManager } from '../types';

export function binaryCommand(manager: PackageManager, binary: string) {
  return `${manager === 'npm' ? 'npx' : manager} ${binary}`;
}

export function scriptCommand(manager: PackageManager, script: string) {
  const useRun =
    (manager === 'npm' && script !== 'test' && script !== 'start') ||
    (manager === 'bun' && (script === 'build' || script === 'test'));
  return `${manager}${useRun ? ' run' : ''} ${script}`;
}
