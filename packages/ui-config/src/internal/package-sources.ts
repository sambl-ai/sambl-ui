import { readFile, realpath } from 'node:fs/promises';
import { findPackageJSON } from 'node:module';
import { join, sep } from 'node:path';

function installedManifest(file: string) {
  // Use the last node_modules segment for scoped packages and pnpm's real paths.
  const marker = `${sep}node_modules${sep}`;
  const index = file.lastIndexOf(marker);
  if (index < 0) return;
  const base = file.slice(0, index + marker.length);
  const parts = file.slice(base.length).split(sep);
  if (!parts[0] || parts[0].startsWith('.')) return;
  return join(base, ...parts.slice(0, parts[0].startsWith('@') ? 2 : 1), 'package.json');
}

async function dependencies(path: string) {
  const manifest: Record<string, unknown> = JSON.parse(await readFile(path, 'utf8'));
  const names = new Set<string>();
  for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    const deps = manifest[key];
    if (typeof deps === 'object' && deps !== null)
      for (const name of Object.keys(deps)) names.add(name);
  }
  return names;
}

async function dependencyManifest(name: string, owner: string) {
  if (!/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name)) return;
  try {
    const path = findPackageJSON(name, owner);
    if (path) return await realpath(path);
  } catch (error) {
    // Peer and optional dependencies may be absent in this installation.
    if (
      !(
        error instanceof Error &&
        'code' in error &&
        (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'ENOENT')
      )
    )
      throw error;
  }
}

/** Check manifests before reading package code. Only follow imported files in Sambl consumers. */
export function createPackageFilter() {
  const selected = new Map<string, boolean>();
  const edges = new Map<string, string[]>();
  return async (file: string) => {
    const start = installedManifest(file);
    if (!start) return true;
    const pending = new Set([start]);
    for (const path of pending) {
      const known = selected.get(path);
      if (known) {
        selected.set(start, true);
        return true;
      }
      if (known === false) continue;
      let links = edges.get(path);
      if (!links) {
        const names = await dependencies(path);
        if (names.has('@sambl/ui')) {
          selected.set(path, true);
          selected.set(start, true);
          return true;
        }
        const resolved = await Promise.all(
          [...names].map((name) => dependencyManifest(name, path)),
        );
        links = resolved.filter((entry): entry is string => !!entry);
        edges.set(path, links);
      }
      for (const link of links) pending.add(link);
    }
    for (const path of pending) selected.set(path, false);
    return false;
  };
}
