import { copyFile, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateIcons } from '@sambl/icons-generator';
import { createDefaultTokenContract } from '@sambl/token-contract';
import {
  compositionExamples,
  createUiCodeReferenceSnapshot,
  renderFieldPreview,
  runUiCode,
  sliderTemplate,
  supportsExampleParts,
  uiPartCombinations,
} from '@sambl/token-contract/ui-code';
import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import { format } from 'prettier';
import { generateApi } from './generate-api.mjs';
import { writeRuntime } from './runtime.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicPath = join(root, 'public');
const generatedPath = join(root, 'src/generated');
if (
  uiCodeApiManifest.schemaVersion !== 1 ||
  !uiCodeApiManifest.components.button?.parts.includes('Root')
) {
  throw new Error('Invalid @sambl/ui public API manifest');
}
const contract = createDefaultTokenContract();
const reference = createUiCodeReferenceSnapshot(contract, uiCodeApiManifest);
await mkdir(publicPath, { recursive: true });
await mkdir(generatedPath, { recursive: true });
await generateIcons({
  inputDir: join(root, 'examples/raw-icons'),
  outputDir: join(generatedPath, 'icons'),
});
await copyFile(join(root, 'examples/raw-icons/plus.svg'), join(publicPath, 'plus.svg'));
const liveEntries = [];
const previewComponents = new Map();
const previewSources = [];
const formatted = new Map();
const generatedModules = new Set();

const previewVariants = (component) => {
  const base = [{ key: '', parts: [], dimensions: {}, partProps: {} }];
  for (const example of compositionExamples[component.name] ?? [])
    base.push({ key: example, example, parts: [], dimensions: {}, partProps: {} });
  if (component.name === 'field') return base;
  const api = reference.publicApi?.components[component.name];
  for (const parts of uiPartCombinations(component.name, api.parts)) {
    if (supportsExampleParts(component.name)) {
      for (const example of compositionExamples[component.name] ?? []) {
        if (['unit-render-props', 'currency-render-props'].includes(example)) continue;
        base.push({
          key: [...parts, example].sort().join('+'),
          example,
          parts,
          dimensions: {},
          partProps: {},
        });
      }
    }
    base.push({ key: [...parts].sort().join('+'), parts, dimensions: {}, partProps: {} });
  }
  if (component.name === 'markdown') {
    for (const tag of component.dimensionValues.tag ?? []) {
      base.push({ key: `tag-${tag}`, parts: [], dimensions: { tag }, partProps: {} });
    }
  }
  if (component.name === 'shape') {
    base.push({
      key: 'vector',
      parts: [],
      dimensions: {},
      partProps: { Vector: { shape: 'circle' } },
    });
  }
  return base;
};

const spreadOnTag = (code, tag, spread) => {
  const start = code.search(new RegExp(`<${tag.replaceAll('.', '\\.')}(?=[\\s/>])`));
  if (start < 0) return code;
  const end = code.slice(start).search(/(?<!=)>/) + start;
  if (end < start) throw new Error(`Unclosed preview tag ${tag}`);
  const insertion = code[end - 1] === '/' ? end - 1 : end;
  return `${code.slice(0, insertion)} {...${spread}}${code.slice(insertion)}`;
};

const injectPreviewProps = (code, api, component) => {
  const preferred = api.parts.length ? `${api.exportName}.Root` : api.exportName;
  const fallback = code.match(/<([A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z0-9]*)?)(?=[\s/>])/);
  const target = code.includes(`<${preferred}`) ? preferred : fallback?.[1];
  if (!target) throw new Error(`No preview root for ${api.exportName}`);
  let output = spreadOnTag(code, target, 'rootProps').replace(
    '<NotificationProvider toaster=',
    '<NotificationProvider {...(comparisonLabel ? { "aria-label": "Notifications · " + comparisonLabel } : {})} toaster=',
  );
  if (api.exportName === 'Snackbar')
    output = output
      .replace('const intent = ', 'const intent = String(rootProps.intent ?? ')
      .replace(/(const intent = String.*);/, '$1);');
  if (api.exportName === 'List')
    output = output.replaceAll('<List.Item>', '<List.Item {...partProps.Item}>');
  for (const part of Object.keys(component.partProps ?? {})) {
    output = spreadOnTag(output, `${api.exportName}.${part}`, `partProps.${part}`);
  }
  if (api.exportName === 'Image') {
    output = spreadOnTag(output, 'Image.Img', 'mediaProps');
  }
  if (api.exportName === 'Markdown') {
    output = spreadOnTag(output, 'Markdown.Image', 'mediaProps');
  }
  return output;
};

for (const component of reference.components) {
  const api = reference.publicApi?.components[component.name];
  if (!api) continue;
  for (const variant of previewVariants(component)) {
    const inputs =
      component.name === 'image' || variant.dimensions.tag === 'image'
        ? { src: '/image-example.png', alt: 'Abstract colorful shapes' }
        : variant.example
          ? { example: variant.example }
          : {};
    const result = runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: component.name,
        section: component.section,
        selection: {
          inputs,
          parts: variant.parts,
          dimensions: variant.dimensions,
          partProps: variant.partProps,
        },
      },
      reference,
    );
    if (!result.ok) {
      throw new Error(
        `${component.section}.${component.name}: ${result.diagnostics.map((item) => item.message).join('; ')}`,
      );
    }
    if (
      !variant.example &&
      !variant.dimensions.tag &&
      !variant.partProps.Vector &&
      (variant.parts.length === 0 || variant.parts.length === 2)
    ) {
      const text = result.data.code;
      formatted.set(
        text,
        (await format(text, { parser: 'babel-ts', singleQuote: true, printWidth: 80 })).trimEnd(),
      );
    }
    const source =
      component.name === 'field'
        ? renderFieldPreview(variant.example)
        : component.name === 'slider'
          ? sliderTemplate('', inputs, variant.parts, true)
          : result.data.code;
    let code = injectPreviewProps(source, api, component);
    if (
      ['input', 'inline-input', 'textarea'].includes(component.name) &&
      ['unit', 'unit-render-props'].includes(variant.example)
    ) {
      const unit = code.match(/unit: '([^']+)'/)?.[1];
      if (!unit) throw new Error(`No Intl unit in ${component.name}`);
      code = code
        .replace(
          /aria-label="([^"]+)"/,
          (_, label) =>
            `aria-label={unitOptions?.unit && unitOptions.unit !== "${unit}" ? "Amount in " + unitOptions.unit : "${label}"}`,
        )
        .replace(
          /unit: '[^']+'(?:, unitDisplay: 'short')?/,
          `unit: unitOptions?.unit ?? "${unit}", unitDisplay: unitOptions?.unitDisplay ?? "short"`,
        );
    }
    if (
      ['input', 'inline-input', 'textarea'].includes(component.name) &&
      ['currency', 'currency-render-props'].includes(variant.example)
    ) {
      code = code
        .replace(
          'aria-label="Amount in USD"',
          'aria-label={"Amount in " + (currencyOptions?.currency ?? "USD")}',
        )
        .replace(
          /currency: 'USD'(?:, currencyDisplay: 'symbol')?/,
          'currency: currencyOptions?.currency ?? "USD", currencyDisplay: currencyOptions?.currencyDisplay ?? "symbol"',
        );
    }
    const imported = previewComponents.get(component.name) ?? new Set();
    for (const name of result.data.runtime.components) imported.add(name);
    previewSources.push(code);
    previewComponents.set(component.name, imported);
    const expressionStart =
      typeof code === 'string' ? [...code.matchAll(/^<[A-Z]/gm)].at(-1)?.index : undefined;
    if (expressionStart === undefined || !code.endsWith(';')) {
      throw new Error(`Cannot make live module for ${component.section}.${component.name}`);
    }
    const moduleName = `${component.section}-${component.name}${variant.key ? `-${variant.key.toLowerCase()}` : ''}`;
    generatedModules.add(`${moduleName}.tsx`);
    const nested = code.includes('function Example()');
    const params =
      'rootProps, partProps, mediaProps, comparisonLabel, fieldOptions = {}' +
      (component.name === 'slider' ? ', sliderOptions = sliderSettings({})' : '') +
      (['input', 'inline-input', 'textarea'].includes(component.name) &&
      ['unit', 'unit-render-props'].includes(variant.example)
        ? ', unitOptions'
        : '') +
      (['input', 'inline-input', 'textarea'].includes(component.name) &&
      ['currency', 'currency-render-props'].includes(variant.example)
        ? ', currencyOptions'
        : '');
    const extraImport =
      component.name === 'slider'
        ? "import { sliderSettings } from '@sambl/token-contract/ui-code';"
        : '';
    const declarations = code
      .slice(0, expressionStart)
      .replace('function Example()', `function Example({ ${params} }: PreviewSelection)`);
    const expression = nested
      ? code.slice(expressionStart, -1).replace('<Example />', '<Example {...props} />')
      : code.slice(expressionStart, -1);
    await writeFile(
      join(generatedPath, `${moduleName}.tsx`),
      `// Generated from runUiCode and the public API manifest. Do not edit.\nimport type { PreviewSelection } from '../preview-selection';\n${extraImport}\n${declarations}\n\nexport default function GeneratedExample(props: PreviewSelection) {\n  const { ${params} } = props;\n  return (${expression});\n}\n`,
    );
    const key = `${component.section}:${component.name}${variant.key ? `:${variant.key}` : ''}`;
    liveEntries.push(`  '${key}': () => import('./${moduleName}'),`);
  }
}
await writeFile(
  join(generatedPath, 'live-index.ts'),
  `// Generated from runUiCode. Do not edit.\nimport type { ComponentType } from 'react';\nimport type { PreviewSelection } from '../preview-selection';\nexport const liveModules: Record<string, () => Promise<{ default: ComponentType<PreviewSelection> }>> = {\n${liveEntries.join('\n')}\n};\n`,
);
await generateApi(root, generatedPath, uiCodeApiManifest.components);
await Promise.all([
  writeFile(join(generatedPath, 'formatted.json'), JSON.stringify(Object.fromEntries(formatted))),
  writeFile(join(publicPath, 'reference.json'), `${JSON.stringify(reference)}\n`),
  writeRuntime(generatedPath, contract, previewComponents, previewSources),
  copyFile(
    join(root, '../ui-storybook/src/stories/library/image-example.png'),
    join(publicPath, 'image-example.png'),
  ),
  copyFile(join(root, 'examples/logo.svg'), join(publicPath, 'logo.svg')),
  ...['favicon.svg', 'favicon.ico'].map((asset) =>
    copyFile(join(root, '../ui-storybook/public', asset), join(publicPath, asset)),
  ),
]);

for (const file of await readdir(generatedPath)) {
  if (!file.endsWith('.tsx') || generatedModules.has(file)) continue;
  const path = join(generatedPath, file);
  if (
    (await readFile(path, 'utf8')).startsWith(
      '// Generated from runUiCode and the public API manifest.',
    )
  )
    await unlink(path);
}
