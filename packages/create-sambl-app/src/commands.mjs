export function scriptCommand(packageManager, script) {
  const useRun =
    (packageManager === 'npm' && script !== 'test' && script !== 'start') ||
    (packageManager === 'bun' && (script === 'build' || script === 'test'));
  return `${packageManager}${useRun ? ' run' : ''} ${script}`;
}

export function isProjectInstruction(path) {
  return path.endsWith('.md');
}

export function adaptProjectCommands(content, packageManager) {
  if (packageManager === 'pnpm') return content;
  const runner = packageManager === 'npm' ? 'npx' : packageManager;
  const create = {
    npm: 'npx @sambl/create-sambl-app',
    yarn: 'yarn create @sambl/sambl-app',
    bun: 'bunx @sambl/create-sambl-app',
  }[packageManager];
  return content
    .replace(/\bpnpm (?:exec )?(sambl-[\w-]+|playwright|tsc)\b/g, `${runner} $1`)
    .replace(/\bpnpm create @sambl\/sambl-app\b([^\n`;&|]*)/g, (_, args) => {
      const flag = /--package-manager(?:\s+|=)\w+/;
      const selection = `--package-manager ${packageManager}`;
      return flag.test(args)
        ? create + args.replace(flag, selection)
        : `${create} ${selection}${args}`;
    })
    .replaceAll('pnpm install', `${packageManager} install`)
    .replace(
      /\bpnpm (start|typecheck|lint|test|unused|build|dev|hooks)(:[\w:-]+)?\b/g,
      (_, script, suffix) => scriptCommand(packageManager, script + (suffix ?? '')),
    );
}

export function isAdaptedTemplateFile(path) {
  return (
    isProjectInstruction(path) ||
    path === 'Dockerfile' ||
    path === 'biome.json' ||
    path === 'src/app/page.tsx' ||
    path === 'src/routes/index.tsx'
  );
}

export function adaptTemplateContent(path, content, packageManager, layout, template) {
  if (path === 'biome.json') {
    if (!/^ {2}"root": false,\n/m.test(content)) {
      throw new Error('Starter Biome configuration must inherit the workspace root.');
    }
    return content.replace(/^ {2}"root": false,\n/m, '');
  }
  const appPath = layout === 'monorepo' ? 'apps/web/' : '';
  if (path === 'Dockerfile') {
    return content
      .replaceAll('\r\n', '\n')
      .replace(/^# (next|tanstack)\n([\s\S]*?)^# \/\1\n/gm, (_, name, body) =>
        name === template ? body : '',
      )
      .replaceAll('{{appPath}}', appPath);
  }
  if (isProjectInstruction(path)) {
    const markdown = content
      .replaceAll('\r\n', '\n')
      .replace(
        /^<!-- (next|tanstack|single|monorepo) -->\n([\s\S]*?)^<!-- \/\1 -->\n/gm,
        (_, name, body) => (name === template || name === layout ? body : ''),
      )
      .replaceAll('{{framework}}', template === 'next' ? 'Next.js' : 'TanStack Start')
      .replaceAll('{{template}}', template)
      .replaceAll('{{appPath}}', appPath);
    return adaptProjectCommands(markdown, packageManager);
  }
  const marker = 'packageManager="pnpm" layout="single"';
  if (!content.includes(marker))
    throw new Error('Starter route is missing its environment marker.');
  return content.replace(marker, `packageManager="${packageManager}" layout="${layout}"`);
}
