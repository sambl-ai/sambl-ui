/** Emit a lazy catalog without turning mode names into object-literal prototype setters. */
export function createPlatformCatalogSource({
  platforms,
  platformImports,
  recipeMetadata,
  moduleNames,
  commonJs = false,
}) {
  const extension = commonJs ? 'cjs' : 'js';
  const loaders = platforms.map(
    (mode) =>
      `[${JSON.stringify(mode)}]: () => import(${JSON.stringify(`./${moduleNames[mode]}/index.${extension}`)}).then(module => module.config)`,
  );
  const declarations = {
    platforms: JSON.stringify(platforms),
    platformImports: `Object.fromEntries(${JSON.stringify(Object.entries(platformImports))})`,
    recipeMetadata: `JSON.parse(${JSON.stringify(JSON.stringify(recipeMetadata))})`,
  };
  const data = Object.entries(declarations)
    .map(([name, source]) =>
      commonJs ? `exports.${name} = ${source};` : `export const ${name} = ${source};`,
    )
    .join('\n');
  const functionBody =
    'if (!Object.hasOwn(loaders, mode)) throw new Error("Unknown platform mode: " + mode);\nreturn loaders[mode]();';
  const load = commonJs
    ? `exports.loadPlatformConfig = async function(mode) { ${functionBody} };`
    : `export async function loadPlatformConfig(mode) { ${functionBody} }`;
  return `${commonJs ? '"use strict";\n' : ''}${data}\nconst loaders = {${loaders.join(',')}};\n${load}\n`;
}
