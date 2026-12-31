import type { TokenContractV1, TokenLeaf } from '../contracts';
import { createDefaultTokenContract } from '../defaults';
import { canonicalJsonValue, cloneJsonValue, isRecord } from '../internal/json';
import { collectTokenLeafEntries } from '../internal/tokens';
import { migrateComponentCategories } from '../migration';
import { validateTokenContract } from '../validation';
import { isProjectContract, isProjectJson, projectToken, sameTokenShape } from './project-values';

export type UiProjectChange = {
  /** Exact keys leading to a token leaf, excluding the final value property. */
  path: readonly string[];
  value: TokenLeaf['value'];
};

export type UiProjectRequest = { schemaVersion: 1 } & (
  | { action: 'create'; contract?: TokenContractV1 }
  | { action: 'validate'; contract: TokenContractV1 }
  | {
      action: 'preview' | 'apply';
      contract: TokenContractV1;
      baseRevision: string;
      changes: readonly UiProjectChange[];
    }
);

export type UiProjectDiagnostic = { code: string; message: string; path?: string };
export type UiProjectResult = {
  schemaVersion: 1;
  diagnostics: UiProjectDiagnostic[];
} & (
  | { ok: true; contract: TokenContractV1; revision: string; changedPaths: string[][] }
  | { ok: false }
);

function failure(code: string, message: string, path?: string): UiProjectResult {
  return {
    schemaVersion: 1,
    ok: false,
    diagnostics: [
      { code, message: message.slice(0, 360), ...(path ? { path: path.slice(0, 256) } : {}) },
    ],
  };
}

async function revisionOf(contract: TokenContractV1) {
  const bytes = new TextEncoder().encode(canonicalJsonValue(contract));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function checkContract(contract: TokenContractV1) {
  const issues = validateTokenContract(contract).issues.filter(
    (issue) => issue.severity === 'error',
  );
  // A bad source can cause many downstream reference errors. Report the cause first.
  const first =
    issues.find((issue) => issue.code === 'CYCLE_DETECTED') ??
    issues.find((issue) => issue.code !== 'REF_NOT_FOUND') ??
    issues[0];
  if (first) return failure(first.code, first.message, first.path);
  for (const { path, token } of collectTokenLeafEntries(contract)) {
    if (!sameTokenShape(token.type, token.value, token.value))
      return failure('SCHEMA_INVALID', 'Invalid token value structure.', path);
  }
  return undefined;
}

function replaceValues(
  contract: TokenContractV1,
  changes: readonly UiProjectChange[],
  changedPaths: string[][],
) {
  if (!Array.isArray(changes) || !changes.length)
    return failure('INVALID_CHANGE', 'Expected a non-empty changes array.');
  const seen = new Set<TokenLeaf>();
  for (const [index, change] of changes.entries()) {
    const where = `changes[${index}]`;
    if (
      !isRecord(change) ||
      !Object.hasOwn(change, 'value') ||
      Object.keys(change).length !== 2 ||
      !Array.isArray(change.path)
    )
      return failure('INVALID_CHANGE', 'Expected only path and value.', where);
    const token = projectToken(contract, change.path);
    if (!token)
      return failure(
        'INVALID_PATH',
        'Expected an existing editable token path, without the value suffix.',
        where,
      );
    if (seen.has(token))
      return failure('DUPLICATE_PATH', 'Supply one replacement per token.', where);
    seen.add(token);
    if (canonicalJsonValue(token.value) === canonicalJsonValue(change.value)) continue;
    if (!sameTokenShape(token.type, token.value, change.value))
      return failure(
        'INVALID_CHANGE',
        'Replace only the token value. Import a contract to change its structure.',
        where,
      );
    token.value = change.value as TokenLeaf['value'];
    changedPaths.push([...change.path]);
  }
  return undefined;
}

async function evaluate(request: UiProjectRequest): Promise<UiProjectResult> {
  if (!isRecord(request) || request.schemaVersion !== 1)
    return failure('SCHEMA_INVALID', 'Expected project schemaVersion 1.');
  const editing = request.action === 'preview' || request.action === 'apply';
  if (!editing && request.action !== 'create' && request.action !== 'validate')
    return failure('INVALID_ARGUMENT', 'Unknown project action.');
  const keys = [
    'schemaVersion',
    'action',
    'contract',
    ...(editing ? ['baseRevision', 'changes'] : []),
  ];
  if (Object.keys(request).some((key) => !keys.includes(key)))
    return failure('INVALID_ARGUMENT', 'Unexpected project request property.');
  const contract =
    request.action === 'create' && !Object.hasOwn(request, 'contract')
      ? createDefaultTokenContract()
      : request.contract;
  if (!isProjectContract(contract))
    return failure('INVALID_CONTRACT', 'Expected a complete Token Contract v1.');
  contract.components = migrateComponentCategories(contract.components);
  const invalid = checkContract(contract);
  if (invalid) return invalid;
  const revision = await revisionOf(contract);
  const changedPaths: string[][] = [];
  if (editing) {
    if (request.baseRevision !== revision)
      return failure(
        'CONFLICT_REVISION',
        'Revalidate the current contract and preview the changes again.',
      );
    const issue = replaceValues(contract, request.changes, changedPaths);
    if (issue) return issue;
    const rejected = checkContract(contract);
    if (rejected) return rejected;
  }
  return {
    schemaVersion: 1,
    ok: true,
    contract,
    revision: changedPaths.length ? await revisionOf(contract) : revision,
    changedPaths,
    diagnostics: [],
  };
}

/** No I/O or mutation. Preview and apply compute the same validated candidate from one revision. */
export async function runUiProject(request: UiProjectRequest): Promise<UiProjectResult> {
  try {
    if (!isProjectJson(request))
      return failure('SCHEMA_INVALID', 'Expected JSON data without reserved object keys.');
    if (!globalThis.crypto?.subtle)
      return failure('CRYPTO_UNAVAILABLE', 'Web Crypto is required for project revisions.');
    // Snapshot all arguments before the asynchronous revision check.
    return await evaluate(cloneJsonValue(request));
  } catch {
    return failure(
      'INVALID_CONTRACT',
      'Malformed project data. Check the contract and replacement values.',
    );
  }
}
