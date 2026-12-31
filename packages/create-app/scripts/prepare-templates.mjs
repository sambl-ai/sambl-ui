import { copyFile, lstat, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { source, templateFiles } from './template-source.mjs';

const destination = fileURLToPath(new URL('../packed-templates/', import.meta.url));
await rm(destination, { recursive: true, force: true });
await mkdir(join(destination, 'blobs'), { recursive: true });

// Store common files once. Numeric names survive npm pack filters for dotfiles and hooks.
const blobs = new Map();
for (const template of ['tanstack', 'next']) {
  const files = [];
  const destinations = new Set();
  for (const { file, path } of templateFiles(template)) {
    if (destinations.has(path)) throw new Error(`Conflicting ${template} template file ${path}`);
    destinations.add(path);
    if (!blobs.has(file)) {
      const input = join(source, file);
      if (!(await lstat(input)).isFile()) throw new Error(`Unsupported template file ${file}`);
      const blob = `blobs/${String(blobs.size).padStart(4, '0')}`;
      await copyFile(input, join(destination, blob));
      blobs.set(file, blob);
    }
    files.push({ path, file: blobs.get(file) });
  }
  if (!destinations.has('package.json')) throw new Error(`Missing tracked ${template} template`);
  const target = join(destination, template);
  await mkdir(target);
  await writeFile(join(target, '_files.json'), `${JSON.stringify(files, null, 2)}\n`);
  console.log(`Packed ${template} template with ${files.length} files`);
}
