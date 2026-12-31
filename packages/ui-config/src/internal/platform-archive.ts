import type { UiConfigCompilation, UiConfigPlatformCompilations } from '../types';
import { platformModuleName } from './platform-module-name';
import { runtimeArchiveFiles } from './runtime-archive';

const platformDirectory = (mode: string): string => `platforms/${platformModuleName(mode)}`;

export function platformArchiveFiles(
  results: UiConfigPlatformCompilations,
  external = false,
): Record<string, string> {
  const entries = Object.entries(results);
  if (!entries.length) throw new Error('No platform configurations to archive');
  const files: Record<string, string> = {};
  // Mode names are authored data; a null prototype keeps names such as __proto__ as entries.
  const manifest: Record<string, string> = Object.create(null);
  for (const [mode, result] of entries) {
    if (result.diagnostics.some((issue) => issue.severity === 'error'))
      throw new Error(`Cannot archive platform ${mode} with compilation errors`);
    if (!result.runtimeConfig) throw new Error(`Missing runtime configuration for ${mode}`);
    const directory = platformDirectory(mode);
    manifest[mode] = `./${directory}/${external ? 'system' : 'config'}`;
    const runtime = runtimeArchiveFiles(result);
    if (external) files[`${directory}/sambl.css`] = result.runtimeConfig.css;
    for (const [path, content] of Object.entries(runtime)) {
      if (!path.startsWith('sambl/')) continue;
      if (
        external
          ? path === 'sambl/config.ts'
          : ['sambl/system.ts', 'sambl/recipes.ts'].includes(path)
      )
        continue;
      files[`${directory}/${path.slice('sambl/'.length)}`] = content;
    }
  }
  files['platforms.json'] = `${JSON.stringify(manifest, null, 2)}\n`;
  const first = manifest.web ?? Object.values(manifest)[0] ?? '';
  files['README.md'] = external
    ? staticReadme
    : `# Use one Sambl platform configuration

Each directory under \`platforms/\` contains a complete, independent configuration for one mode of the platform collection. \`platforms.json\` maps the original mode names to module paths. Encoded directory names preserve arbitrary names safely.

1. Copy only the platform directory you need into your application's \`src/\` directory.
2. Install the React library: \`pnpm add @sambl/ui react react-dom\`.
3. Pass that configuration to the provider:

\`\`\`tsx
import { Button, SamblProvider } from '@sambl/ui';
import config from '${first}';

export function App() {
  return <SamblProvider config={config}>
    <Button.Root>Continue</Button.Root>
  </SamblProvider>;
}
\`\`\`

Adjust the relative import path to the directory you copied. Keep its generated TypeScript files within tsconfig's include paths. Importing the configuration also connects its generated recipe and style types. The configuration contains the CSS and recipe data; SamblProvider installs that stylesheet and its reset. No CSS or type import, Panda, PostCSS, compiler or build step is required. Use \`resetCss={false}\` when your application supplies its own reset.

To test another platform, dynamically import its \`config\` module and replace the provider's \`config\` prop. The previous platform stylesheet is removed. Load only one platform at a time; do not combine their stylesheets. Theme modes and media queries remain available within each platform.

Replace the selected platform directory as a unit when exporting an updated design. Source contract and compiler configuration are included only when requested, once under \`source/\`; they are not browser dependencies.
`;
  return files;
}

export function archiveSources(result: UiConfigCompilation): Record<string, string> {
  return Object.fromEntries(
    ['contract.json', 'config.json', 'sambl/diagnostics.json'].flatMap((path) => {
      const source = result.files[path];
      return source ? [[`source/${path}`, `${JSON.stringify(JSON.parse(source))}\n`]] : [];
    }),
  );
}

const staticReadme = `# Fixed-platform Sambl UI for SSR and client apps

Copy one folder from platforms/ and install @sambl/ui with React and React DOM. Keep all generated files in the TypeScript project. Set resetCss={false} on SamblProvider if your app supplies a reset.

For a fixed platform and SSR, link \`sambl.css\` in the document head (or import it once through your bundler) and use \`system\` from \`./system\` instead of the provider's \`config\` prop. This avoids shipping the same stylesheet in HTML and JavaScript. The shared reset is still managed by the provider. Do not install both sources of styles.

For a smaller production bundle, run \`pnpm sambl-ui-recipes --project tsconfig.json --platform src/sambl/web\` with TypeScript 7 in the app. Use named imports from @sambl/ui. The CLI writes selected-system.ts with dependencies of all imported components including shared recipes. Re-run after adding components. Append \`--check\` in CI to catch missing dependencies or stale selection.

\`\`\`tsx
import { SamblProvider, Button } from '@sambl/ui';
import { system } from './selected-system';
import './sambl.css';

export function App() {
  return <SamblProvider system={system}><Button.Root>Continue</Button.Root></SamblProvider>;
}
\`\`\`

Use the complete system if the set of components is not known at build time. Keep the separate stylesheet out of applications that switch platforms at runtime.

`;
