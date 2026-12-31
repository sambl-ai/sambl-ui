import { link, lstat, open, readFile, rename, unlink } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { TokenContractV1 } from '../contracts';
import { compileFigmaComponentKit } from '../figma-kit';
import { isRecord } from '../internal/json';
import { runUiProject, type UiProjectRequest } from '../ui-code';
import { projectToken } from '../ui-code/project-values';

const usage = `sambl-ui-gen project <action> [--json]
  create [--contract source.json] --out contract.json
  validate --contract contract.json
  figma-plan --contract contract.json [--family Button]
  preview --contract contract.json --changes changes.json
  apply --contract contract.json --changes changes.json --out contract.json
Only apply may replace its own input file. Other destinations must be new.
Changes: {"baseRevision":"<revision>","changes":[{"path":["core","size","300"],"value":36}]}`;

class ProjectCliError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function invalid(message: string): never {
  throw new ProjectCliError('INVALID_ARGUMENT', message);
}

function optionsOf(args: string[]) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      contract: { type: 'string' },
      changes: { type: 'string' },
      family: { type: 'string' },
      out: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return;
  const [action] = positionals;
  if (
    positionals.length !== 1 ||
    (action !== 'figma-plan' &&
      action !== 'create' &&
      action !== 'validate' &&
      action !== 'preview' &&
      action !== 'apply')
  )
    invalid('Expected project create, validate, figma-plan, preview or apply.');
  if (values.family !== undefined && action !== 'figma-plan')
    invalid('--family is supported only for figma-plan.');
  for (const key of ['contract', 'changes', 'out', 'family'] as const) {
    const count = args.filter((arg) => arg === `--${key}` || arg.startsWith(`--${key}=`)).length;
    if (count > 1 || (count && !values[key]?.trim())) invalid(`Supply one non-empty --${key}.`);
  }
  if (action !== 'create' && !values.contract) invalid('--contract is required.');
  if ((action === 'apply' || action === 'preview') !== Boolean(values.changes))
    invalid('--changes is required only for preview and apply.');
  if ((action === 'create' || action === 'apply') !== Boolean(values.out))
    invalid('--out is required only for create and apply.');
  return { action, ...values } as const;
}

async function readSource(path: string) {
  try {
    const file = resolve(path);
    const text = await readFile(file, 'utf8');
    return { path: file, text, data: JSON.parse(text) as unknown };
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new ProjectCliError('INVALID_JSON', 'Malformed JSON in project input.');
    throw new ProjectCliError(
      'READ_FAILED',
      'Could not read project input. Check the path and permissions.',
    );
  }
}

type Source = Awaited<ReturnType<typeof readSource>>;

function editRequest(
  source: Source | undefined,
  patch: unknown,
  action: 'preview' | 'apply',
): UiProjectRequest {
  if (
    !source ||
    !isRecord(patch) ||
    Object.keys(patch).length !== 2 ||
    typeof patch.baseRevision !== 'string' ||
    !Array.isArray(patch.changes)
  )
    invalid('Expected a changes file with baseRevision and changes.');
  return {
    schemaVersion: 1,
    action,
    contract: source.data as TokenContractV1,
    baseRevision: patch.baseRevision,
    changes: patch.changes,
  };
}

/** Exclusive sibling also serializes concurrent writers. Never unlink a file we did not create. */
async function save(contract: TokenContractV1, destination: string, input?: Source) {
  const target = resolve(destination);
  const temporary = join(dirname(target), `.${basename(target)}.sambl-tmp`);
  const file = await open(temporary, 'wx', 0o600);
  let renamed = false;
  try {
    try {
      await file.writeFile(`${JSON.stringify(contract, null, 2)}\n`);
      await file.sync();
    } finally {
      await file.close();
    }
    if (input && (await readFile(input.path, 'utf8')) !== input.text)
      throw new ProjectCliError(
        'CONFLICT_REVISION',
        'Contract changed during apply. Preview again.',
      );
    if (input && input.path === target) {
      if (!(await lstat(target)).isFile())
        invalid('In-place apply requires a regular contract file.');
      await rename(temporary, target);
      renamed = true;
    } else {
      // Atomic creation without replacing an existing file or symlink.
      await link(temporary, target);
    }
  } finally {
    if (!renamed) await unlink(temporary);
  }
}

function summary(value: unknown) {
  const text = JSON.stringify(value);
  return text.length > 240 ? { preview: `${text.slice(0, 237)}…`, truncated: true } : value;
}

async function execute(args: string[]) {
  const options = optionsOf(args);
  if (!options) return usage;
  const { action, contract, changes, out } = options;
  const input = contract ? await readSource(contract) : undefined;
  const request: UiProjectRequest =
    action === 'apply' || action === 'preview'
      ? editRequest(input, changes && (await readSource(changes)).data, action)
      : action === 'create' && !input
        ? { schemaVersion: 1, action }
        : {
            schemaVersion: 1,
            action: action === 'figma-plan' ? 'validate' : action,
            contract: input?.data as TokenContractV1,
          };
  const result = await runUiProject(request);
  if (!result.ok) return { ...result, action };
  if (out) await save(result.contract, out, action === 'apply' ? input : undefined);
  const { contract: model, ...compact } = result;
  if (action === 'figma-plan') {
    try {
      const componentKitPlan = compileFigmaComponentKit(model, {
        families: options.family ? [options.family] : undefined,
      });
      return { ...compact, action, componentKitPlan };
    } catch (error) {
      invalid(error instanceof Error ? error.message : 'Invalid Figma component plan.');
    }
  }
  if (action !== 'preview') return { ...compact, action, out };
  return {
    ...compact,
    action,
    changes: result.changedPaths.map((path) => ({
      path,
      before: summary(projectToken(input?.data as TokenContractV1, path)?.value),
      after: summary(projectToken(model, path)?.value),
    })),
  };
}

export async function runProjectCli(args: string[]) {
  try {
    const result = await execute(args);
    if (typeof result === 'string') {
      process.stdout.write(`${result}\n`);
      return;
    }
    if (!result.ok) process.exitCode = 1;
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.exitCode = 1;
    const diagnostic =
      error instanceof ProjectCliError
        ? error
        : error instanceof TypeError
          ? new ProjectCliError('INVALID_ARGUMENT', 'Check project arguments with --help.')
          : new ProjectCliError(
              'WRITE_FAILED',
              'Could not write --out. Check for an existing output, concurrent writer or missing directory.',
            );
    process.stdout.write(
      `${JSON.stringify({
        schemaVersion: 1,
        ok: false,
        diagnostics: [{ code: diagnostic.code, message: diagnostic.message }],
      })}\n`,
    );
  }
}
