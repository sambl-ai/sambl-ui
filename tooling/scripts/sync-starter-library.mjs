import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { compileTokenContractPreview } from '../../packages/token-contract/dist/index.js';
import { componentTokenPath } from './starter-library-components.mjs';
import {
  colorLiteral,
  getAtPath,
  isAlphaProxy,
  normalizeCompiledVariables,
  normalizeNativeInventory,
  readJson,
  setAtPath,
  variableKey,
  withoutVariableLeaves,
} from './starter-library-data.mjs';
import { collectNestedModeGroups, toNestedModeToken } from './starter-library-nested-modes.mjs';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const inventoryPath = process.argv[2];
if (!inventoryPath)
  throw new Error(
    'Usage: node tooling/scripts/sync-starter-library.mjs <read-only-variable-export.json>',
  );
const inventory = readJson(resolve(inventoryPath));
const starterPath = resolve(repoRoot, 'packages/token-contract/src/defaults/starter-contract.json');
const fixturePath = resolve(
  repoRoot,
  'packages/token-contract/src/__tests__/fixtures/starter-library-projection.json',
);
const original = readJson(starterPath);
const oldPlans = compileTokenContractPreview({ contract: original }).plan.variablesPlan ?? [];
const originalPaths = new Map(
  oldPlans
    .filter((plan) => !plan.figmaOnly)
    .map((plan) => [variableKey(plan.collectionName, plan.variableName), plan.tokenPath]),
);
const contract = withoutVariableLeaves(original);
contract.core ??= {};
contract.core.palette ??= {};
contract.semantic ??= {};
contract.components ??= { items: {}, shared: {} };
contract.components.items ??= {};
contract.components.shared ??= {};
contract.components.stateSchema = { groups: {} };
const collections = new Map(inventory.collections.map((collection) => [collection.id, collection]));
const variables = new Map(inventory.variables.map((variable) => [variable.id, variable]));
const nestedModes = collectNestedModeGroups(inventory);
const paths = new Map();
const canonicalPaths = new Set();
contract.modeCollections = Object.fromEntries(
  inventory.collections
    .filter((collection) => collection.name !== 'core')
    .map((collection) => [
      collection.name,
      {
        modes: [
          ...collection.modes.filter((mode) => mode.modeId === collection.defaultModeId),
          ...collection.modes.filter((mode) => mode.modeId !== collection.defaultModeId),
        ].map((mode) => mode.name),
      },
    ]),
);

for (const variable of inventory.variables) {
  if (isAlphaProxy(variable) || nestedModes.branchIds.has(variable.id)) continue;
  const collection = collections.get(variable.variableCollectionId);
  const segments = variable.name.split('/');
  const isComponent = ['components', 'shared-components'].includes(segments[0]);
  const sourceComponent =
    original.components[segments[0] === 'components' ? 'items' : 'shared']?.[segments[1]];
  const path = isComponent
    ? componentTokenPath(variable.name, contract, sourceComponent)
    : (originalPaths.get(variableKey(collection.name, variable.name)) ??
      (variable.name === 'name'
        ? `semantic.collection-name.${collection.name}`
        : segments[0] === 'semantic-typography'
          ? `semantic.typography.${segments.slice(1).join('.')}`
          : ['palette', 'radius', 'size', 'space', 'stroke', 'typography'].includes(segments[0])
            ? `core.${segments.join('.')}`
            : `semantic.${segments.join('.')}`));
  if (canonicalPaths.has(path)) throw new Error(`Duplicate canonical path ${path}`);
  canonicalPaths.add(path);
  paths.set(variable.id, path);
}

const convertValue = (value) => {
  if (value?.type === 'VARIABLE_ALIAS') {
    const target = variables.get(value.id);
    if (!target) throw new Error(`Unresolved alias ${value.id}`);
    if (isAlphaProxy(target)) {
      const parts = target.name.split('/');
      return { color: `{core.${parts.slice(0, -1).join('.')}}`, alpha: Number(parts.at(-1)) / 100 };
    }
    return `{${paths.get(value.id)}}`;
  }
  if (value && typeof value === 'object' && 'r' in value) return colorLiteral(value);
  if (value && typeof value === 'object')
    throw new Error(`Unsupported native variable value ${JSON.stringify(value)}`);
  return value;
};

const typeNames = { BOOLEAN: 'boolean', COLOR: 'color', FLOAT: 'number', STRING: 'string' };
for (const variable of inventory.variables) {
  if (isAlphaProxy(variable) || nestedModes.branchIds.has(variable.id)) continue;
  const path = paths.get(variable.id);
  const collection = collections.get(variable.variableCollectionId);
  const valueType = typeNames[variable.resolvedType];
  if (!valueType) throw new Error(`Unsupported variable type ${variable.resolvedType}`);
  const values = nestedModes.groups.has(variable.id)
    ? {}
    : Object.fromEntries(
        collection.modes.map((mode) => [
          mode.name,
          convertValue(variable.valuesByMode[mode.modeId]),
        ]),
      );
  const token = nestedModes.groups.has(variable.id)
    ? toNestedModeToken(nestedModes.groups.get(variable.id), valueType, convertValue)
    : collection.name === 'core'
      ? {
          type: valueType,
          value:
            values[collection.modes.find((mode) => mode.modeId === collection.defaultModeId).name],
        }
      : { type: 'modes', value: { collection: collection.name, valueType, values } };
  const originalToken = getAtPath(original, path);
  if (originalToken?.description) token.description = originalToken.description;
  setAtPath(contract, path, token);
}

if (contract.metadata) delete contract.metadata.figmaVariableScopes;
const preview = compileTokenContractPreview({ contract });
const byPlanName = new Map(
  (preview.plan.variablesPlan ?? []).map((plan) => [
    variableKey(plan.collectionName, plan.variableName),
    plan,
  ]),
);
const overrides = {};
for (const variable of inventory.variables) {
  if (
    isAlphaProxy(variable) ||
    nestedModes.branchIds.has(variable.id) ||
    variable.resolvedType === 'BOOLEAN'
  )
    continue;
  const plan = byPlanName.get(
    variableKey(collections.get(variable.variableCollectionId).name, variable.name),
  );
  if (
    !plan ||
    JSON.stringify(plan.scopes.toSorted()) !== JSON.stringify(variable.scopes.toSorted())
  ) {
    overrides[paths.get(variable.id)] = variable.scopes;
  }
}
contract.metadata = { ...contract.metadata, figmaVariableScopes: overrides };
const finalPreview = compileTokenContractPreview({ contract });
if (finalPreview.diagnostics.length)
  throw new Error(`Imported contract has diagnostics: ${JSON.stringify(finalPreview.diagnostics)}`);
const expected = normalizeNativeInventory(inventory);
const actual = normalizeCompiledVariables(finalPreview.plan.variablesPlan ?? []);
if (!isDeepStrictEqual(actual, expected)) {
  const index = expected.findIndex(
    (variable, position) => !isDeepStrictEqual(variable, actual[position]),
  );
  throw new Error(
    `Import does not preserve the source inventory (${expected.length} expected, ${actual.length} compiled). First difference: ${JSON.stringify({ expected: expected[index], actual: actual[index] })}`,
  );
}
writeFileSync(starterPath, `${JSON.stringify(contract, null, 2)}\n`);
writeFileSync(fixturePath, `${JSON.stringify(expected, null, 2)}\n`);
console.log(
  JSON.stringify(
    {
      variables: inventory.variables.length,
      tokenLeaves: paths.size,
      alphaProxies: inventory.variables.filter(isAlphaProxy).length,
      nestedModeBranches: nestedModes.branchIds.size,
      scopeOverrides: Object.keys(overrides).length,
      preliminaryDiagnostics: preview.diagnostics.slice(0, 8),
    },
    null,
    2,
  ),
);
