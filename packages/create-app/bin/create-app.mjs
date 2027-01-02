#!/usr/bin/env node

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Cancelled, chooseProject } from '../src/choices.mjs';
import { scriptCommand } from '../src/commands.mjs';
import { scaffold } from '../src/scaffold.mjs';

const help = `Usage: pnpm dlx @sambl/create-app@latest [project-name] [options]

Create an app in a new directory (default my-sambl-app).
In a terminal, choose any missing layout and framework with ↑/↓ and Enter.
Press Esc or Ctrl+C to cancel before creating files.

Options
  --layout <single|monorepo>    Single app or Turborepo with apps/web (default single)
  --template <tanstack|next>    TanStack Start or Next.js (default tanstack)
  --package-manager <name>      pnpm, npm, yarn or bun (default pnpm)
  --silent                      Skip prompts and use flags or defaults, as in CI or a pipe
  --no-install                  Create files without installing dependencies
  --packs <directory>           Use local Sambl archives and manifest.json
  -h, --help                    Show this help
  -v, --version                 Show the package version

Examples
  pnpm dlx @sambl/create-app@latest my-app
  pnpm create @sambl/app my-app --silent --layout monorepo --template next --no-install
  npx @sambl/create-app my-app --package-manager npm
  yarn create @sambl/app my-app --package-manager yarn
  bunx @sambl/create-app my-app --package-manager bun`;

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      template: { type: 'string' },
      layout: { type: 'string' },
      'package-manager': { type: 'string' },
      'no-install': { type: 'boolean' },
      silent: { type: 'boolean' },
      packs: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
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
    if (values.packs === '') throw new Error('Provide a directory for --packs.');
    const choices = await chooseProject(values);
    const source = fileURLToPath(new URL('../packed-templates/', import.meta.url));
    const result = await scaffold({
      source,
      target: positionals[0] ?? 'my-sambl-app',
      ...choices,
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
  process.exitCode = error instanceof Cancelled ? 130 : 1;
}
