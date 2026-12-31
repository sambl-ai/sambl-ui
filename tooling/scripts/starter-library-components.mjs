import { getAtPath, setAtPath } from './starter-library-data.mjs';

const statePriorities = {
  activation: 10,
  fill: 20,
  selection: 30,
  validation: 40,
  interaction: 100,
};

export const componentTokenPath = (name, contract, source) => {
  const [root, componentName, section, ...rest] = name.split('/');
  const componentPath = `components.${root === 'components' ? 'items' : 'shared'}.${componentName}`;
  let component = getAtPath(contract, componentPath);
  if (!component) {
    component = { layers: {}, size: {} };
    setAtPath(contract, componentPath, component);
  }
  component.layers ??= {};
  component.size ??= {};
  component.dimensions ??= {};
  component.dimensionOrder ??= [];
  component.theme ??= { default: { base: {} } };
  component.theme.default ??= { base: {} };
  component.theme.default.base ??= {};
  if (section !== 'variants') {
    if (section === 'size') {
      const layer = rest.at(-2);
      component.layers[layer] ??= source?.layers?.[layer] ?? {};
    }
    return `${componentPath}.${[section, ...rest].join('.')}`;
  }
  const boundary = rest.findIndex((part) => part === 'layers' || part === 'states');
  if (boundary < 0) throw new Error(`Missing layers/states boundary: ${name}`);
  const dimensions = rest.slice(0, boundary).filter((part) => part !== 'base');
  if (dimensions.length % 2) throw new Error(`Incomplete dimension pair: ${name}`);
  const pairs = [];
  for (let index = 0; index < dimensions.length; index += 2) {
    const axis = dimensions[index];
    const value = dimensions[index + 1];
    if (!component.dimensionOrder.includes(axis)) component.dimensionOrder.push(axis);
    component.dimensions[axis] ??= [];
    if (!component.dimensions[axis].includes(value)) component.dimensions[axis].push(value);
    pairs.push([axis, value]);
  }
  const layer = rest.at(-2);
  const property = rest.at(-1);
  component.layers[layer] ??= source?.layers?.[layer] ?? {};
  if (rest[boundary] === 'layers') {
    if (!pairs.length) return `${componentPath}.theme.default.base.${layer}.${property}`;
    const selector = pairs.map(([axis, value]) => `${axis}=${value}`).join('|');
    return `${componentPath}.theme.default.variants.${selector}.${layer}.${property}`;
  }
  const states = rest.slice(boundary + 1, -2);
  if (states.length % 2) throw new Error(`Incomplete state pair: ${name}`);
  for (let index = 0; index < states.length; index += 2) {
    const group = states[index];
    const value = states[index + 1];
    contract.components.stateSchema ??= { groups: {} };
    contract.components.stateSchema.groups[group] ??= {
      priority: statePriorities[group] ?? 50,
      values: {},
    };
    const definition = contract.components.stateSchema.groups[group];
    definition.values[value] ??= Object.keys(definition.values).length;
    pairs.push([group, value]);
  }
  return `${componentPath}.states.${pairs.map(([axis, value]) => `${axis}=${value}`).join('|')}.${layer}.${property}`;
};
