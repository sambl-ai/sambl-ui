import { describe, expect, it } from 'vitest';
import {
  componentStyleDefinition,
  componentStyleProperties,
  createDefaultTokenContract,
  validateTokenContract,
} from '..';

describe('component layer style contract', () => {
  it('accepts the registry defaults on theme layers and keeps color separate from scalars in every section', () => {
    const contract = createDefaultTokenContract();
    const root = contract.components.items.button.theme.default.base.root;
    for (const property of componentStyleProperties) {
      const style = componentStyleDefinition(property);
      if (!style) throw new Error(property);
      root[property] = structuredClone(style.initial);
      if (style.initial.type === 'color') expect(style.group).toBe('Color');
    }
    expect(validateTokenContract(contract).issues).toEqual([]);
    expect(componentStyleDefinition('size', 'label')).toBeUndefined();
    expect(componentStyleDefinition('constructor')).toBeUndefined();
  });
  it('rejects mismatched literals, references and nested modes in shared, state and theme styles', () => {
    const contract = createDefaultTokenContract();
    const root = contract.components.items.button.theme.default.base.root;
    root['border-color'] = { type: 'number', value: 1 };
    root['font-family'] = { type: 'string', value: '{semantic.colors.border.transparent}' };
    const shared = contract.components.shared?.control.states?.['interaction=hover'].root;
    if (!shared) throw new Error('Missing control');
    shared['border-width'] = {
      type: 'modes',
      value: {
        collection: 'theme',
        valueType: 'color',
        values: { light: '#ffffff', dark: '#000000' },
      },
    };
    const paths = validateTokenContract(contract).issues.map((issue) => issue.path);
    for (const field of ['border-color', 'font-family', 'border-width'])
      expect(paths.some((path) => path.includes(field))).toBe(true);
  });
});

it('validates CSS sizes across direct, mode and aliased values', () => {
  const contract = createDefaultTokenContract();
  const root = contract.components.items.button.theme.default.base.root;
  for (const value of [
    'auto',
    '0',
    'inherit',
    'calc(1rem * 2 + 10%)',
    '100%',
    '2.5rem',
    'calc(100% - 2rem)',
    'clamp(1em, 50vw, 40rem)',
  ]) {
    root.width = { type: 'string', value };
    expect(validateTokenContract(contract).issues).toEqual([]);
  }
  for (const value of [
    'red',
    '12',
    '-1px',
    'calc(foo)',
    'calc(100% + 2)',
    'calc(2px * 3px)',
    'auto;display:none',
    '{core.typography.font-family.default}',
  ]) {
    root.width = { type: 'string', value };
    expect(validateTokenContract(contract).valid).toBe(false);
  }
  root.width = {
    type: 'modes',
    value: { collection: 'theme', valueType: 'string', values: { light: 'auto', dark: 'bad' } },
  };
  expect(validateTokenContract(contract).valid).toBe(false);
});

it('checks numeric dimensions and nested aliases while preserving signed offsets and expressions', () => {
  const contract = createDefaultTokenContract();
  const root = contract.components.items.button.theme.default.base.root;
  root['margin-block'] = { type: 'number', value: -8 };
  root.height = {
    type: 'number',
    value: '{components.shared.control.states.interaction=focus.focus-ring.padding} * -1',
  };
  expect(validateTokenContract(contract).issues).toEqual([]);
  root.width = { type: 'number', value: -1 };
  root['font-weight'] = { type: 'number', value: 1100 };
  root['border-width'] = {
    type: 'modes',
    value: {
      collection: 'theme',
      valueType: 'number',
      values: {
        light: 0,
        dark: '{components.shared.control.states.interaction=focus.focus-ring.padding}',
      },
    },
  };
  expect(validateTokenContract(contract).issues.map((i) => i.path)).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/\.root\.width$/),
      expect.stringMatching(/\.root\.font-weight$/),
      expect.stringMatching(/\.root\.border-width$/),
    ]),
  );
});

it('checks each resolved arithmetic result against the style range and active mode', () => {
  const contract = createDefaultTokenContract();
  const root = contract.components.items.button.theme.default.base.root;
  root.width = { type: 'number', value: '{core.space.100} - 10000' };
  expect(validateTokenContract(contract).issues.map((issue) => issue.path)).toContain(
    'components.items.button.theme.default.base.root.width',
  );
  const shared = contract.components.shared?.control.states?.['interaction=hover'].root;
  if (!shared) throw new Error('Missing control');
  shared['margin-inline'] = {
    type: 'modes',
    value: { collection: 'theme', valueType: 'number', values: { light: 10, dark: 1 } },
  };
  const margin = '{components.shared.control.states.interaction=hover.root.margin-inline}';
  root.width = { type: 'number', value: `${margin} - 3` };
  expect(validateTokenContract(contract).issues.map((issue) => issue.path)).toContain(
    'components.items.button.theme.default.base.root.width',
  );
  root.width = {
    type: 'modes',
    value: {
      collection: 'theme',
      valueType: 'number',
      values: { light: `${margin} - 3`, dark: 0 },
    },
  };
  expect(validateTokenContract(contract).issues).toEqual([]);
});
