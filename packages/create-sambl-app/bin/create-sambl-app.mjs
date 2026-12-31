#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { scriptCommand } from '../src/commands.mjs';
import { scaffold } from '../src/scaffold.mjs';

const help = `Usage: pnpm create @sambl/sambl-app [project-name] [options]

Alternative launchers
  npx @sambl/create-sambl-app [project-name] --package-manager npm
  yarn create @sambl/sambl-app [project-name] --package-manager yarn
  bunx @sambl/create-sambl-app [project-name] --package-manager bun

Options
  --template <tanstack|next>     Application framework (default tanstack)
  --layout <single|monorepo>    Project layout (default single)
  --package-manager <name>      pnpm, npm, yarn or bun (default pnpm)
  --no-install                  Create files without installing dependencies
  --packs <directory>           Use local Sambl archives and manifest.json
  --help                        Show this help
  --version                     Show the package version
`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      template: { type: 'string' },
      layout: { type: 'string' },
      'package-manager': { type: 'string' },
      'no-install': { type: 'boolean' },
      packs: { type: 'string' },
      help: { type: 'boolean' },
      version: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(help);
  } else if (values.version) {
    const packagePath = fileURLToPath(new URL('../package.json', import.meta.url));
    const manifest = JSON.parse(await readFile(packagePath, 'utf8'));
    console.log(manifest.version);
  } else {
    if (positionals.length > 1) throw new Error('Provide one project directory.');
    const template = values.template ?? 'tanstack';
    const source = fileURLToPath(new URL('../packed-templates/', import.meta.url));
    const result = await scaffold({
      source,
      target: positionals[0] ?? 'my-sambl-app',
      template,
      layout: values.layout ?? 'single',
      packageManager: values['package-manager'] ?? 'pnpm',
      packs: values.packs ? resolve(values.packs) : undefined,
      install: !values['no-install'],
    });
    const install = result.installed ? '' : `${result.packageManager} install, then `;
    const run = scriptCommand(result.packageManager, 'dev');
    console.log(
      `Created ${result.layout} ${result.template} in ${result.target}. In that directory run ${install}${run}.`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
