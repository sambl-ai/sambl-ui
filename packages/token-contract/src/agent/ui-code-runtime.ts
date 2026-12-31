export const runtimeCommand =
  'pnpm sambl-ui-config --entry ./src/main.tsx --platform web --runtime-out ./src/sambl-config.ts';

/** Read only the named imports emitted by our templates, before any user-provided JSX values. */
export function emittedUiImports(code: string): string[] {
  const [header] = code.split('\n\n', 1);
  const imports = header.matchAll(/^import\s*\{([^}]*)\}\s*from\s*['"]@sambl\/ui['"]/gm);
  const names = new Set<string>();
  for (const [, bindings] of imports) {
    for (const specifier of bindings.split(',')) {
      const [name] = specifier.trim().split(/\s+/, 1);
      if (name && name !== 'type') names.add(name);
    }
  }
  return [...names];
}
