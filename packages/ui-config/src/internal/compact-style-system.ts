import { tokenVariable } from './token-css';

type StyleTokens = Record<string, Record<string, string>>;

function populateAliases(
  produced: Record<string, string>,
  category: string,
  path: string,
  value: string,
) {
  if (category === 'colors') {
    produced[path.split('.').slice(1).join('.')] = value;
    return;
  }
  produced[path] = value;
  const short = path
    .split('.')
    .slice(path.startsWith('core.typography.') ? 3 : 2)
    .join('.');
  if (short && (!produced[short] || path.startsWith('semantic.'))) produced[short] = value;
}

function groupTokens(tokens: StyleTokens) {
  const groups = new Map<string, { category: string; prefix: string; names: string[] }>();
  const extras: StyleTokens = {};
  for (const [category, values] of Object.entries(tokens)) {
    const produced: Record<string, string> = {};
    for (const [key, value] of Object.entries(values)) {
      const path =
        category === 'colors' ? `${key.startsWith('palette.') ? 'core' : 'semantic'}.${key}` : key;
      if (!/^(core|semantic)\./.test(path) || tokenVariable(path, category) !== value) continue;
      const parts = path.split('.');
      const name = parts.pop() ?? '';
      const prefix = parts.join('.');
      const groupKey = `${category}:${prefix}`;
      const group = groups.get(groupKey) ?? { category, prefix, names: [] };
      group.names.push(name);
      groups.set(groupKey, group);
      populateAliases(produced, category, path, value);
    }
    for (const [key, value] of Object.entries(values)) {
      if (produced[key] === value) continue;
      extras[category] ??= {};
      extras[category][key] = value;
    }
  }
  return { groups, extras };
}

/** Encode canonical paths once; aliases and CSS variable spelling are deterministic. */
export function emitCompactStyleTokens(tokens: StyleTokens): string {
  const { groups, extras } = groupTokens(tokens);
  const data = [...groups.values()].map(({ category, prefix, names }) => [category, prefix, names]);
  return `const tokenGroups: Array<[string, string, string[]]> = ${JSON.stringify(data)};
const styleTokens: Record<string, Record<string, string>> = {};
for (const [category, prefix, names] of tokenGroups) {
  const values = styleTokens[category] ??= {};
  for (const name of names) {
    const path = prefix + '.' + name;
    const variable = (category + '-' + path.replaceAll('.', '-'))
      .replace(/[^a-zA-Z0-9_\\u0081-\\uffff-]/g, character => '\\\\' + character)
      .replace(/[A-Z]/g, character => '-' + character.toLowerCase());
    const value = 'var(--' + variable + ')';
    if (category === 'colors') values[path.split('.').slice(1).join('.')] = value;
    else {
      values[path] = value;
      const short = path.split('.').slice(path.startsWith('core.typography.') ? 3 : 2).join('.');
      if (short && (!values[short] || path.startsWith('semantic.'))) values[short] = value;
    }
  }
}
for (const [category, values] of Object.entries(${JSON.stringify(extras)} as Record<string, Record<string, string>>))
  Object.assign(styleTokens[category] ??= {}, values);
`;
}
