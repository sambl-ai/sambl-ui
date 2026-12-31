import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { writeUiConfigDirectory } from '../internal/write-output';

const directories: string[] = [];
const directory = async (): Promise<string> => {
  const path = await mkdtemp(join(tmpdir(), 'sambl-ui-output-'));
  directories.push(path);
  return path;
};
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

describe('UI config CLI output ownership', () => {
  it('regenerates owned files and preserves unrelated files', async () => {
    const path = await directory();
    await writeFile(join(path, 'keep.txt'), 'user data');
    await writeUiConfigDirectory(path, { 'panda.config.ts': 'old', 'sambl/preset.ts': 'preset' });
    await writeUiConfigDirectory(path, { 'panda.config.ts': 'new', 'sambl/preset.ts': 'changed' });
    expect(await readFile(join(path, 'panda.config.ts'), 'utf8')).toBe('new');
    expect(await readFile(join(path, 'keep.txt'), 'utf8')).toBe('user data');
  });

  it('preflights all files before overwriting an unrelated README', async () => {
    const path = await directory();
    await writeUiConfigDirectory(path, { 'panda.config.ts': 'old' });
    await writeFile(join(path, 'README.md'), 'my project');
    await expect(
      writeUiConfigDirectory(path, { 'panda.config.ts': 'new', 'README.md': 'generated' }),
    ).rejects.toThrow('Refusing to overwrite');
    expect(await readFile(join(path, 'panda.config.ts'), 'utf8')).toBe('old');
    expect(await readFile(join(path, 'README.md'), 'utf8')).toBe('my project');
  });

  it('protects manual edits to a previously generated file', async () => {
    const path = await directory();
    await writeUiConfigDirectory(path, { 'panda.config.ts': 'generated' });
    await writeFile(join(path, 'panda.config.ts'), 'edited');
    await expect(writeUiConfigDirectory(path, { 'panda.config.ts': 'next' })).rejects.toThrow(
      'hand-edited',
    );
    expect(await readFile(join(path, 'panda.config.ts'), 'utf8')).toBe('edited');
  });
});
