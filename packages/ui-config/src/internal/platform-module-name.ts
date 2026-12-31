/** Safe and collision-free in package subpaths, filesystems and browser module URLs. */
export function platformModuleName(mode: string): string {
  if (
    /^[a-z][a-z0-9-]*$/.test(mode) &&
    !['cli', 'platforms', 'index', 'vite', 'next'].includes(mode) &&
    !mode.startsWith('mode-')
  )
    return mode;
  return `mode-${[...new TextEncoder().encode(mode)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}
