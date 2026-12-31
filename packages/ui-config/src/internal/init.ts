import { randomUUID } from 'node:crypto';
import { constants, copyFile, lstat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { initArguments } from './cli-options';
import { initInputs } from './init-inputs';
import { compileProjectInputs, defaultTypes, projectTypes } from './project';
import { existingFile, prepareRuntimeFile, writePreparedFiles } from './write-output';

type InitOptions = ReturnType<typeof initArguments>;

function unchanged(current: string, value: unknown) {
  try {
    return isDeepStrictEqual(JSON.parse(current), value);
  } catch {
    return false;
  }
}

async function prepareSource(
  path: string,
  source: { value: unknown; content: string },
  options: InitOptions,
) {
  const current = await existingFile(path);
  if (current !== undefined && (current === source.content || unchanged(current, source.value)))
    return;
  if (options.check) throw new Error(`Stale Sambl source at ${path}. Run init without --check.`);
  if (current !== undefined && !options.replace)
    throw new Error(
      `Refusing to overwrite ${path}. Use --replace to back up and replace changed JSON.`,
    );
  return {
    path,
    content: source.content,
    backup: current === undefined ? undefined : `${path}.${randomUUID()}.bak`,
  };
}

async function preflightDirectories(root: string, files: string[]) {
  for (const file of files) {
    for (let dir = dirname(file); dir.startsWith(root + sep) && dir !== root; dir = dirname(dir)) {
      if (files.includes(dir)) throw new Error(`Output path conflicts with a file: ${dir}`);
      try {
        if (!(await lstat(dir)).isDirectory())
          throw new Error(`Not a regular output directory: ${dir}`);
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
      }
    }
  }
}

/** Preflight the complete import, including any optional standalone module, before writing files. */
export async function prepareInit(root: string, options: InitOptions) {
  const inputs = await initInputs(root, options.input);
  const contract = join(root, 'sambl.contract.json');
  const config = join(root, 'sambl.config.json');
  const target = await defaultTypes(root);
  await preflightDirectories(root, [
    contract,
    config,
    target,
    ...[options.runtime?.target, options.runtime?.css].flatMap((file) =>
      file ? [resolve(root, file)] : [],
    ),
  ]);
  const sources = [
    await prepareSource(contract, inputs.contract, options),
    await prepareSource(config, inputs.config, options),
  ];
  const compiled = compileProjectInputs(
    inputs.contract.value,
    inputs.config.value,
    options.platform,
  );
  const types = await prepareRuntimeFile(target, projectTypes(compiled), options.check);
  const backups = sources.flatMap((source) => (source?.backup ? [source.backup] : []));
  const summary = {
    contract,
    config,
    target,
    platform: compiled.metadata.platform?.mode,
    backups,
    checked: options.check,
  };

  async function write(runtime: Parameters<typeof writePreparedFiles>[0] = []) {
    for (const source of sources) {
      if (source?.backup) await copyFile(source.path, source.backup, constants.COPYFILE_EXCL);
    }
    for (const source of sources) {
      if (source && !source.backup) await writeFile(source.path, source.content, { flag: 'wx' });
    }
    await writePreparedFiles([...sources.filter((source) => source?.backup), types, ...runtime]);
  }
  return { compiled, summary, write };
}
