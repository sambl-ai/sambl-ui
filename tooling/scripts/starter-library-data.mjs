import { readFileSync } from 'node:fs';

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const variableKey = (collection, name) => `${collection}::${name}`;
export const isLeaf = (value) =>
  value && typeof value === 'object' && 'type' in value && 'value' in value;

export const setAtPath = (root, path, value) => {
  const parts = path.split('.');
  let parent = root;
  for (const part of parts.slice(0, -1)) {
    if (isLeaf(parent[part])) throw new Error(`A token shadows the path ${path}`);
    parent[part] ??= {};
    parent = parent[part];
  }
  parent[parts.at(-1)] = value;
};

export const getAtPath = (root, path) =>
  path.split('.').reduce((value, part) => value?.[part], root);

export const withoutVariableLeaves = (value, path = '') => {
  if (path === 'service' || path === 'semantic.styles') return structuredClone(value);
  if (isLeaf(value)) {
    return ['box-shadow', 'transform'].includes(value.type) ||
      /(?:background|color|effect|layout-grid)-style$/.test(path)
      ? structuredClone(value)
      : undefined;
  }
  if (Array.isArray(value) || !value || typeof value !== 'object') return structuredClone(value);
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, child]) => {
      const next = withoutVariableLeaves(child, path ? `${path}.${key}` : key);
      return next === undefined ||
        (next && !Array.isArray(next) && typeof next === 'object' && Object.keys(next).length === 0)
        ? []
        : [[key, next]];
    }),
  );
};

export const colorLiteral = (value) => {
  const channels = [value.r, value.g, value.b];
  const integers = channels.map((channel) => Math.round(channel * 255));
  const rgb = channels.every(
    (channel, index) => Math.fround(channel) === Math.fround(integers[index] / 255),
  )
    ? `#${integers
        .map((channel) => channel.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()}`
    : `rgb(${channels.map((channel) => channel * 255).join(', ')})`;
  if (value.a === undefined || value.a === 1) return rgb;
  const rounded = Math.round(value.a * 1_000_000) / 1_000_000;
  return { color: rgb, alpha: Math.fround(rounded) === value.a ? rounded : value.a };
};

export const isAlphaProxy = (variable) =>
  variable.name.startsWith('palette/') && variable.name.split('/').length === 4;

export const normalizeCompiledVariables = (plans) =>
  plans
    .map((plan) => [
      plan.collectionName,
      plan.variableName,
      plan.resolvedType,
      Object.fromEntries(
        Object.entries(plan.valuesByMode).map(([mode, value]) => {
          if (!value || typeof value !== 'object') return [mode, value];
          if (value.type === 'alias')
            return [mode, { alias: variableKey(value.collectionName, value.ref) }];
          return [
            mode,
            {
              r: Math.fround(value.r),
              g: Math.fround(value.g),
              b: Math.fround(value.b),
              a: Math.fround(value.a ?? 1),
            },
          ];
        }),
      ),
      plan.resolvedType === 'BOOLEAN' ? ['ALL_SCOPES'] : plan.scopes.toSorted(),
    ])
    .sort((left, right) =>
      variableKey(left[0], left[1]).localeCompare(variableKey(right[0], right[1])),
    );

export const normalizeNativeInventory = (inventory) => {
  const collections = new Map(
    inventory.collections.map((collection) => [collection.id, collection]),
  );
  const variables = new Map(inventory.variables.map((variable) => [variable.id, variable]));
  const normalizeValue = (value) => {
    if (value?.type === 'VARIABLE_ALIAS') {
      const target = variables.get(value.id);
      if (!target) throw new Error(`Unresolved alias ${value.id}`);
      return { alias: variableKey(collections.get(target.variableCollectionId).name, target.name) };
    }
    if (value && typeof value === 'object' && 'r' in value) {
      return {
        r: Math.fround(value.r),
        g: Math.fround(value.g),
        b: Math.fround(value.b),
        a: Math.fround(value.a ?? 1),
      };
    }
    return value;
  };
  return inventory.variables
    .map((variable) => {
      const collection = collections.get(variable.variableCollectionId);
      return [
        collection.name,
        variable.name,
        variable.resolvedType,
        Object.fromEntries(
          collection.modes.map((mode) => [
            mode.name,
            normalizeValue(variable.valuesByMode[mode.modeId]),
          ]),
        ),
        variable.scopes.toSorted(),
      ];
    })
    .sort((left, right) =>
      variableKey(left[0], left[1]).localeCompare(variableKey(right[0], right[1])),
    );
};
