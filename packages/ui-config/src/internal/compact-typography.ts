import { tokenVariable } from './token-css';

const fields: Record<string, [string, string]> = {
  fontFamily: ['fonts', 'font-family'],
  fontSize: ['fontSizes', 'font-size'],
  fontWeight: ['fontWeights', 'font-weight'],
  letterSpacing: ['letterSpacings', 'letter-spacing'],
  lineHeight: ['lineHeights', 'line-height'],
};

export function emitCompactTypography(
  classes: Record<string, string>,
  values: Record<string, Record<string, string>>,
): string {
  const names = Object.keys(classes);
  const classOverrides = Object.fromEntries(
    Object.entries(classes).filter(
      ([name, value]) => value !== `sambl-type-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    ),
  );
  const compactNames: string[] = [];
  const overrides: Record<string, Record<string, string>> = {};
  for (const [name, properties] of Object.entries(values)) {
    if (
      Object.keys(properties).length === Object.keys(fields).length &&
      Object.entries(fields).every(
        ([property, [category, css]]) =>
          properties[property] === tokenVariable(`semantic.typography.${name}.${css}`, category),
      )
    )
      compactNames.push(name);
    else overrides[name] = properties;
  }
  return `const typographyNames = ${JSON.stringify(names)};
const typography: Record<string, string> = Object.fromEntries(typographyNames.map(name => [name, 'sambl-type-' + name.replace(/[^a-zA-Z0-9_-]/g, '-')]));
Object.assign(typography, ${JSON.stringify(classOverrides)});
const typographyFields: Record<string, [string, string]> = ${JSON.stringify(fields)};
const typographyValues: Record<string, Record<string, string>> = ${JSON.stringify(overrides)};
for (const name of ${JSON.stringify(compactNames)}) {
  typographyValues[name] = Object.fromEntries(Object.entries(typographyFields).map(([property, [category, css]]) => {
    const path = 'semantic.typography.' + name + '.' + css;
    const variable = (category + '-' + path.replaceAll('.', '-'))
      .replace(/[^a-zA-Z0-9_\\u0081-\\uffff-]/g, character => '\\\\' + character)
      .replace(/[A-Z]/g, character => '-' + character.toLowerCase());
    return [property, 'var(--' + variable + ')'];
  }));
}
`;
}
