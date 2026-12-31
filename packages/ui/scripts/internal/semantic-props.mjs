import * as ts from 'typescript/ast';
export function publicNames(source) {
  const names = new Set();
  for (const statement of source.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || statement.isTypeOnly)
      continue;
    if (!ts.isNamedExports(statement.exportClause)) continue;
    for (const element of statement.exportClause.elements) {
      if (!element.isTypeOnly) names.add(element.name.text);
    }
  }
  return names;
}

// Only booleans applied by the generated examples. The coverage build typechecks
// each owner against the published declarations, including non-root controls.
const field = ['disabled', 'readOnly', 'invalid', 'required'];
const choice = ['disabled', 'readOnly', 'invalid'];
const action = ['disabled', 'loading'];
const native = ['disabled', 'readOnly', 'required'];
const input = [...native, 'showMask'];
const owners = {
  button: { Root: action },
  'flex-button': { Root: action },
  tappable: { Root: ['disabled'] },
  input: { Root: ['invalid', 'loading', ...input] },
  'inline-input': { Root: [...input, 'aria-invalid'] },
  textarea: { Root: ['invalid', ...input, 'autoResize'] },
  field: { Root: [...native, 'error'] },
  checkbox: { Root: field },
  radio: { Root: choice, Item: ['disabled'] },
  'segmented-control': { Root: choice, Item: ['disabled'] },
  switch: { Root: field },
  select: { Root: field, Item: ['loading'] },
  slider: { Root: choice },
  chips: { Root: ['disabled', 'multiple'], Item: ['disabled'] },
  accordion: { Root: ['disabled', 'multiple'], Item: ['disabled'] },
  tabs: { Trigger: ['disabled'] },
  dropdown: { Item: ['disabled'] },
};
export function semanticProps(name) {
  if (name === 'character-count')
    return {
      Root: {
        count: { type: 'number', values: [] },
        total: { type: 'number', values: [] },
        error: { type: 'boolean', values: ['true', 'false'], acceptsCustom: true },
      },
    };
  if (name === 'tooltip')
    return {
      Root: {
        openDelay: { type: 'number', values: [] },
        disabled: { type: 'boolean', values: ['true', 'false'] },
      },
    };
  const states = Object.fromEntries(
    Object.entries(owners[name] ?? {}).map(([part, keys]) => [
      part,
      Object.fromEntries(
        keys.map((key) => [
          key,
          {
            type: 'boolean',
            values: ['true', 'false'],
            ...(key === 'error' ? { acceptsCustom: true } : {}),
          },
        ]),
      ),
    ]),
  );
  const symbolPlacement = { values: ['start', 'end', 'inline'] };
  if (name === 'inline-input' || name === 'input') {
    return { ...states, Root: { ...states.Root, symbolPlacement } };
  }
  if (name === 'textarea') {
    const alignSelf = { values: ['flex-start', 'center', 'flex-end'] };
    return {
      ...states,
      AddonStart: { alignSelf },
      AddonEnd: { alignSelf },
      Root: {
        ...states.Root,
        symbolPlacement,
        rows: { type: 'number', values: [] },
        maxRows: { type: 'number', values: [] },
      },
    };
  }
  return states;
}
