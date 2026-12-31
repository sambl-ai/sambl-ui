import { parseArgs } from 'node:util';
import { source, templateFiles } from '../../packages/create-sambl-app/scripts/template-source.mjs';
import { scriptCommand } from '../../packages/create-sambl-app/src/commands.mjs';
import { scaffold } from '../../packages/create-sambl-app/src/scaffold.mjs';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    registry: { type: 'boolean' },
    packs: { type: 'string' },
    'package-manager': { type: 'string' },
    layout: { type: 'string' },
  },
});
const [template, path] = positionals;
if (
  !['tanstack', 'next'].includes(template) ||
  !path ||
  positionals.length !== 2 ||
  (values.registry && values.packs)
) {
  throw new Error(
    'Usage: pnpm ui:starter <tanstack|next> <new-directory> [--layout <single|monorepo>] [--packs <directory> | --registry] [--package-manager <pnpm|npm|yarn|bun>]',
  );
}
const packs = values.registry
  ? undefined
  : (values.packs ?? (await import('./pack-ui.mjs')).destination);
const project = await scaffold({
  source,
  target: path,
  template,
  layout: values.layout ?? 'single',
  packageManager: values['package-manager'] ?? 'pnpm',
  files: templateFiles(template),
  packs,
});
const run = scriptCommand(project.packageManager, 'dev');
console.log(
  `Created ${project.layout} ${template} in ${project.target}. In that directory run ${project.packageManager} install, then ${run}.`,
);
