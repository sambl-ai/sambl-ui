import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript-compiler';
import { defaults } from './behavior-defaults.mjs';

// Use the published barrel and its final overload, after Sambl's Omit and mapped types.
function apiChecker(root, components) {
  const file = join(root, '__api__.mts');
  const paths = [];
  const declarations = ["import type * as UI from '@sambl/ui';", 'type Styles=UI.SamblStyleProps;'];
  function register(owner, part, type) {
    declarations.push(`type Props${paths.length} = ${type};`);
    paths.push({ owner, part });
  }
  for (const { exportName, parts } of Object.values(components)) {
    for (const part of parts.length ? parts : [''])
      register(
        exportName,
        part || 'Root',
        `Parameters<typeof UI.${exportName}${part ? `.${part}` : ''}>[0]`,
      );
  }
  register('NotificationProvider', 'createToaster', 'Parameters<typeof UI.createToaster>[0]');
  register(
    'NotificationProvider',
    'toast',
    'Parameters<ReturnType<typeof UI.createToaster<React.ReactNode>>["create"]>[0]',
  );
  register(
    'NotificationProvider',
    'toaster',
    'ReturnType<typeof UI.createToaster<React.ReactNode>>',
  );
  const opts = {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: ['react'],
  };
  const host = ts.createCompilerHost(opts);
  const read = host.readFile;
  host.readFile = (path) => (path === file ? declarations.join('\n') : read(path));
  const program = ts.createProgram([file], opts, host);
  const source = program.getSourceFile(file);
  const errors = program.getSemanticDiagnostics(source);
  if (errors.length) throw new Error(ts.formatDiagnostics(errors, host));
  const checker = program.getTypeChecker();
  const [common, ...parts] = source.statements
    .filter(ts.isTypeAliasDeclaration)
    .map((node) => checker.getTypeAtLocation(node));
  return {
    paths,
    parts,
    checker,
    styles: new Map(common.getProperties().map((p) => [p.name, checker.getTypeOfSymbol(p)])),
  };
}
// Filter by declaration, not spelling. Ark may own e.g. disabled, name or value.
function nativeOnly(p) {
  return (
    p.declarations?.length &&
    p.declarations.every((d) =>
      /\/(?:@types\/react\/[^/]+|lib\.dom)\.d\.[cm]?ts$/.test(d.getSourceFile().fileName),
    )
  );
}
function isSharedStyle(p, styles, checker) {
  const base = styles.get(p.name);
  if (!base) return false;
  const prop = checker.getTypeOfSymbol(p);
  return (
    base === prop ||
    label(checker, prop).startsWith('(SamblCssProperties &') ||
    (checker.isTypeAssignableTo(prop, base) && checker.isTypeAssignableTo(base, prop))
  );
}
function include(p, styles, checker) {
  return (
    !nativeOnly(p) &&
    !['key', 'ref', 'className'].includes(p.name) &&
    !p.name.startsWith('__@') &&
    !isSharedStyle(p, styles, checker)
  );
}
function label(checker, type) {
  return checker
    .typeToString(
      type,
      undefined,
      ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope,
    )
    .replaceAll(/import\("[^"]+"\)\./g, '')
    .replace(/ \| undefined$/, '');
}
function propInfo(checker, p, expand) {
  const type = checker.getTypeOfSymbol(p);
  const text =
    p.name === 'preset' && label(checker, type).startsWith('ResponsiveValue<')
      ? 'ResponsiveValue<TypographyPreset>'
      : label(checker, type);
  const required = !(p.flags & ts.SymbolFlags.Optional);
  const description = ts
    .displayPartsToString(p.getDocumentationComment(checker))
    .replace(/\s+/g, ' ')
    .trim();
  const tag = p
    .getJsDocTags(checker)
    .find((t) => t.name === 'default' || t.name === 'defaultValue');
  const value = tag?.text && ts.displayPartsToString(tag.text);
  const files = p.declarations?.map((d) => d.getSourceFile().fileName) ?? [];
  const origin = files.some((path) => path.includes('/@ark-ui/') || path.includes('/@zag-js/'))
    ? 'Ark UI'
    : 'Sambl';
  const result = {
    origin,
    name: p.name,
    type: text,
    required,
    description,
    ...(value ? { default: value } : {}),
  };
  if (!expand || ['children', 'preset', 'as', 'asChild', 'style', 'toaster'].includes(p.name))
    return result;
  const clean = checker.getNonNullableType(type);
  const signature = clean.getCallSignatures()[0];
  let details = clean;
  if (signature) {
    const arg = signature.parameters[0];
    if (!arg || !/^on[A-Z]/.test(p.name) || text.includes('EventHandler')) return result;
    details = checker.getNonNullableType(checker.getTypeOfSymbol(arg));
  }
  if (
    !(
      details.flags & ts.TypeFlags.Object ||
      (details.isUnion() &&
        details.types.every((t) => t.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) ||
      details.isIntersection()
    ) ||
    checker.isArrayType(details) ||
    details.getCallSignatures().length
  )
    return result;
  const nested = [
    ...new Map(
      (details.isUnion() ? details.types : [details])
        .flatMap((entry) => entry.getProperties())
        .map((entry) => [entry.name, entry]),
    ).values(),
  ].filter((entry) => !entry.name.startsWith('__@') && !nativeOnly(entry));
  if (nested.length && nested.length <= 55)
    result.options = nested.map((key) => propInfo(checker, key, false));
  return result;
}
function applyDefaults(owner, part, props) {
  for (const prop of props) {
    const key = [owner, part, prop.name].filter(Boolean).join('.');
    const override = defaults[key];
    if (override !== undefined) prop.default = override;
    if (key === 'Tooltip.Root.positioning') {
      const placement = prop.options?.find((option) => option.name === 'placement');
      if (placement) placement.default = 'bottom';
    }
  }
}
async function writeApiPages(directory, docs) {
  const pages = new Set();
  for (const [owner, entries] of Object.entries(docs)) {
    const filename = `${owner}.json`;
    pages.add(filename);
    await writeFile(join(directory, filename), JSON.stringify(entries));
  }
  // Vite includes every JSON file in this generated directory, even for retired exports.
  for (const file of await readdir(directory, { withFileTypes: true })) {
    if (file.isFile() && file.name.endsWith('.json') && !pages.has(file.name))
      await rm(join(directory, file.name), { force: true });
  }
}

export async function generateApi(root, generated, components) {
  const { paths, parts, checker, styles } = apiChecker(root, components);
  const directory = join(generated, 'api');
  await mkdir(directory, { recursive: true });
  const docs = {};
  const search = {};
  const compound = new Set(
    Object.values(components)
      .filter((c) => c.parts.length)
      .map((c) => c.exportName),
  );
  for (const [index, { owner, part }] of paths.entries()) {
    const type = parts[index];
    if (!type || type.flags & ts.TypeFlags.Any)
      throw new Error(`Unknown declarations: ${owner}.${part}`);
    const props = type
      .getProperties()
      .filter((p) => include(p, styles, checker))
      .map((p) => propInfo(checker, p, true));
    const direct = part === 'Root' && !compound.has(owner);
    applyDefaults(owner, direct ? '' : part, props);
    docs[owner] ??= {};
    const names = new Set(props.map((p) => p.name));
    docs[owner][part] = props.map((p) => ({
      ...p,
      ...(names.has(`default${p.name[0].toUpperCase()}${p.name.slice(1)}`)
        ? { controlled: true }
        : {}),
    }));
    search[owner] ??= { properties: new Set(), shared: [] };
    for (const p of props) {
      const path = direct ? '' : `${part}.`;
      if (p.origin === 'Sambl' && !p.required && ['as', 'asChild', 'preset'].includes(p.name)) {
        search[owner].shared.push(path + p.name);
        continue;
      }
      search[owner].properties.add(path + p.name);
      for (const sub of p.options ?? [])
        search[owner].properties.add(`${path}${p.name}.${sub.name}`);
    }
  }
  await writeApiPages(directory, docs);
  await writeFile(
    join(generated, 'prop-index.json'),
    JSON.stringify(
      Object.fromEntries(
        Object.entries(search).map(([owner, { properties, shared }]) => [
          owner,
          { properties: [...properties], shared },
        ]),
      ),
    ),
  );
  console.log(
    `Checked ${Object.keys(docs).length} public families and ${paths.length} signatures against installed declarations.`,
  );
}
