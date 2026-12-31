import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getMediaCollection } from '@sambl/token-contract';
import { compileUiConfig, createUiRuntimeConfig, mediaBoundsFor } from '@sambl/ui-config';

function pixels(width) {
  return Number.parseFloat(width) * (width.endsWith('em') ? 16 : 1);
}
function mediaOptions(contract, platform) {
  const key = getMediaCollection(contract);
  if (!key) return [];

  return contract.modeCollections[key].modes.flatMap((name) => {
    const bounds = mediaBoundsFor(contract, key, name, platform?.mode);
    const width = bounds?.minWidth ?? bounds?.maxWidth;
    if (!width) return [];
    const size =
      bounds?.minWidth && pixels(bounds.minWidth) > 0
        ? Math.ceil(pixels(bounds.minWidth))
        : Math.floor(pixels(bounds?.maxWidth ?? width));
    if (!(size > 0 && Number.isFinite(size))) return [];
    return [
      {
        name,
        size,
        label: [name, [bounds?.minWidth, bounds?.maxWidth].filter(Boolean).join(' – ')].join(' · '),
      },
    ];
  });
}

// Use a single cacheable token and keyframe sheet across the document and all frames.
// Keep all preset values available for the Core guide and responsive controls.
function splitStyles(css, count) {
  const start = css.indexOf('@layer recipes.slots{');
  if (start === -1 && count) throw new Error('Expected compiled recipe layers');
  return start < 0 ? [css, ''] : [css.slice(0, start), css.slice(start)];
}

function runtimeSheets({ css, recipeDefinitions }) {
  return splitStyles(css, Object.keys(recipeDefinitions).length);
}

const shellSites = [
  {
    component: 'Button',
    part: 'Root',
    props: {
      size: ['300', '400'],
      variant: ['primary', 'secondary', 'tertiary'],
      intent: ['brand', 'neutral'],
    },
  },
  { component: 'Input', part: 'Root', props: { size: [null, '400'] } },
  { component: 'RichIcon', part: 'Root', props: { size: ['600'], shape: null } },
  ...['Checkbox', 'Link', 'Separator', 'Textarea'].map((component) => ({
    component,
    part: 'Root',
    props: {},
  })),
];

async function writePreviews(folder, result, previewComponents) {
  const directory = join(folder, 'previews');
  await mkdir(directory, { recursive: true });
  const stale = new Set(await readdir(directory));
  await Promise.all(
    Array.from(previewComponents, async ([name, components]) => {
      // A frame may switch examples and compare arbitrary variants. Keep the entire
      // family, including transitive recipe dependencies and the comparison button.
      const runtime = createUiRuntimeConfig(result, {
        components: [...new Set([...components, 'Button'])],
        tokens: [],
        presets: [],
        sites: components.has('Button')
          ? []
          : [
              {
                component: 'Button',
                part: 'Root',
                props: { size: ['300'], intent: ['neutral'], variant: ['tertiary'] },
              },
            ],
      });
      const [, css] = runtimeSheets(runtime);
      stale.delete(`${name}.css`);
      stale.delete(`${name}.json`);
      await Promise.all([
        writeFile(join(directory, `${name}.css`), css),
        writeFile(join(directory, `${name}.json`), JSON.stringify(runtime.recipeDefinitions)),
      ]);
    }),
  );
  for (const file of stale) if (/\.(css|json)$/.test(file)) await unlink(join(directory, file));
}

// Keep the token lookup in Core complete, but generate CSS for the typography
// presets actually rendered by the site and its live examples.
async function usedPresets(folder, previewSources, full) {
  const parent = join(folder, '..');
  const files = (await readdir(parent)).filter((name) => name.endsWith('.tsx'));
  const pages = await Promise.all(files.map((name) => readFile(join(parent, name), 'utf8')));
  const text = [...pages, ...previewSources].join('\n');
  return Object.keys(full.typography).filter((key) => text.includes(key));
}
export async function writeRuntime(folder, contract, previewComponents, previewSources) {
  const result = compileUiConfig(contract, {}, { platform: 'web' });
  const full = createUiRuntimeConfig(result);
  const presets = await usedPresets(folder, previewSources, full);
  const shell = createUiRuntimeConfig(result, {
    components: [
      'Button',
      'Checkbox',
      'Input',
      'Link',
      'RichIcon',
      'Select',
      'Separator',
      'Textarea',
    ],
    sites: shellSites,
    tokens: ['*'],
    presets,
  });
  const components = new Set([...shellSites.map((site) => site.component), 'Select']);
  for (const group of previewComponents.values()) for (const name of group) components.add(name);
  const [common] = runtimeSheets(
    createUiRuntimeConfig(result, { components: [...components], tokens: ['*'], presets }),
  );
  const [, css] = runtimeSheets(shell);
  const defaults = Object.fromEntries(
    Object.entries(full.recipeDefinitions).map(([name, recipe]) => [name, recipe.css.defaults]),
  );
  const docs = {
    config: { ...shell, css: '' },
    defaults,
    media: mediaOptions(contract, full.platform),
  };
  await Promise.all([
    writeFile(join(folder, 'docs.json'), JSON.stringify(docs)),
    writeFile(join(folder, 'base.css'), common),
    writeFile(join(folder, 'docs.css'), css),
    writePreviews(folder, result, previewComponents),
  ]);
}
