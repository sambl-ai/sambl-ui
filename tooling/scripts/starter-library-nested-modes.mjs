export const collectNestedModeGroups = (inventory) => {
  const collections = new Map(
    inventory.collections.map((collection) => [collection.id, collection]),
  );
  const byName = new Map(inventory.variables.map((variable) => [variable.name, variable]));
  const groups = new Map();
  const branchIds = new Set();
  for (const variable of inventory.variables) {
    if (variable.name.startsWith('palette/')) continue;
    const collection = collections.get(variable.variableCollectionId);
    const branches = collection.modes.map((mode) => byName.get(`${variable.name}/${mode.name}`));
    if (branches.some((branch) => !branch)) continue;
    const outerCollection = collections.get(branches[0].variableCollectionId);
    if (
      !branches.every(
        (branch, index) =>
          branch.variableCollectionId === outerCollection.id &&
          variable.valuesByMode[collection.modes[index].modeId]?.id === branch.id,
      )
    ) {
      throw new Error(`Ambiguous nested mode selector ${variable.name}`);
    }
    groups.set(variable.id, { branches, innerCollection: collection, outerCollection });
    for (const branch of branches) branchIds.add(branch.id);
  }
  return { branchIds, groups };
};

export const toNestedModeToken = (group, valueType, convertValue) => ({
  type: 'modes',
  value: {
    collection: group.outerCollection.name,
    valueType: 'modes',
    values: Object.fromEntries(
      group.outerCollection.modes.map((outerMode) => [
        outerMode.name,
        {
          collection: group.innerCollection.name,
          valueType,
          values: Object.fromEntries(
            group.innerCollection.modes.map((innerMode, index) => [
              innerMode.name,
              convertValue(group.branches[index].valuesByMode[outerMode.modeId]),
            ]),
          ),
        },
      ]),
    ),
  },
});
