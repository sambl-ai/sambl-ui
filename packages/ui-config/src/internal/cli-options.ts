import { parseArgs } from 'node:util';

export const help = `sambl-ui-config [--contract <file>] [--config <JSON or file>] [--platform <mode>]

In Vite, add samblUi() from @sambl/ui-config/vite to plugins in vite.config.ts.
Import config from @sambl/ui-config/web for automatic selection in dev and build.

Initialize local sources and full TypeScript declarations
  sambl-ui-config init [contract.json|config.json|create-config.zip] [--platform <mode>]
                       [--runtime-out <file.ts> --entry <main.tsx>] [--replace | --check]
  Writes sambl.contract.json and sambl.config.json in the project root.
  Omit the input to use discovered files or starter defaults. Accepts ZIPs with source JSON.
  --replace backs up changed JSON to .bak files. --check verifies outputs without writing.
  Vite samblUi() and Next.js withSamblUi() generate runtime automatically.

Generate TypeScript declarations for all project recipes and tokens
  sambl-ui-config typegen [--contract <file>] [--config <JSON or file>] [--platform <mode>]
                          [--out <file.d.ts>] [--check]
  Reads project files from the current directory or uses the starter defaults.
  Writes src/sambl.d.ts, app/sambl.d.ts or sambl.d.ts. --check only verifies the file.
  Run this before tsc when the type checker runs before Vite.

Generate a standalone module for SamblProvider without the Vite plugin
  --runtime-out <file.ts|file.js|file.mjs>   Write a standalone module (starter defaults to web)
  --entry <file>                             Trace imports from a JS/TS entry (repeatable)
  --scan <dir or file>                       Scan a complete directory or one file directly
  --css-out <file.css>                       Write separate CSS to import once in the app
  --recipes <JSON>                           Add combinations, e.g. '{"Button":{"include":[{"size":"400"}]}}'
  --components Button,Input                  Keep complete recipes, including dynamic or MDX usage
  --tokens colors.overlay.neutral,spacing:100  Keep extra tokens for computed props
  --presets text.300.default                 Keep extra typography presets
  --check                                    Fail if the module needs regeneration

  sambl-ui-config --entry ./src/main.tsx --platform web --runtime-out ./src/sambl-config.ts
  sambl-ui-config --components Button --runtime-out ./src/sambl-config.ts

Import the generated config instead of @sambl/ui-config/web. Regenerate before building.
Project discovery follows typegen. Use --contract, --config and --platform to override.

Export the complete project with --contract <file>
  --out <dir>   Write editable compiler artifacts
  --zip <file>  Write independent platform configurations
  --include-sources  Add project JSON to --zip for later init
  Use either or both outputs. --platform selects one mode.
  Regeneration replaces unchanged generated files only.
  API loading is deferred until backend contract persistence is available.
`;

const text = { type: 'string' } as const;

function list(value: string | undefined, name: string): string[] {
  if (value === undefined) return [];
  const values = value.split(',').map((item) => item.trim());
  if (values.some((item) => !item)) throw new Error(`Provide comma-separated names for --${name}`);
  return values;
}

export function typegenArguments(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      contract: text,
      config: text,
      platform: text,
      out: text,
      check: { type: 'boolean', default: false },
    },
  });
  if (values.out !== undefined && !values.out.endsWith('.d.ts'))
    throw new Error('Choose a .d.ts file for --out.');
  return values;
}

const runtimeOptions = {
  platform: text,
  'runtime-out': text,
  scan: text,
  entry: { ...text, multiple: true },
  components: text,
  recipes: text,
  'css-out': text,
  tokens: text,
  presets: text,
  check: { type: 'boolean', default: false },
} as const;

type RuntimeValues = ReturnType<typeof parseArgs<{ options: typeof runtimeOptions }>>['values'];

function runtimeArguments(values: RuntimeValues, init = false) {
  const { scan, check, 'runtime-out': target } = values;
  const entries = values.entry ?? [];
  if (entries.length && scan !== undefined) throw new Error('Choose --entry or --scan.');
  const components = list(values.components, 'components');
  const tokens = list(values.tokens, 'tokens');
  const presets = list(values.presets, 'presets');
  const css = values['css-out'];
  if (css !== undefined && (!target || !css.endsWith('.css')))
    throw new Error('Use --css-out <file.css> with --runtime-out.');
  const selected =
    entries.length ||
    scan ||
    components.length ||
    tokens.length ||
    presets.length ||
    values.recipes;
  if (target) {
    if (!selected && !init)
      throw new Error(
        'Provide --entry, --scan, --components, --recipes, --tokens or --presets for --runtime-out.',
      );
    if (!/\.(?:ts|m?js)$/.test(target) || target.endsWith('.d.ts'))
      throw new Error('Choose a .ts, .js or .mjs file for --runtime-out.');
    return {
      target,
      entries,
      scan,
      auto: !selected,
      components,
      recipes: values.recipes,
      tokens,
      presets,
      check,
      css,
    };
  }
  if (selected || (check && !init))
    throw new Error('Provide --runtime-out <file> for a runtime selection.');
}

export function initArguments(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    options: { ...runtimeOptions, replace: { type: 'boolean', default: false } },
    allowPositionals: true,
  });
  if (positionals.length > 1) throw new Error('Provide only one Sambl JSON or ZIP file.');
  if (values.replace && values.check) throw new Error('Use --replace separately from --check.');
  return {
    input: positionals[0],
    platform: values.platform,
    check: values.check,
    replace: values.replace,
    runtime: runtimeArguments(values, true),
  };
}

export function readArguments(args: string[]) {
  if (args.some((arg) => ['--api', '--api-token', '--project'].includes(arg))) {
    throw new Error(
      'Sambl API mode is unavailable until backend contract persistence is implemented. Use --contract <file>.',
    );
  }
  const { values } = parseArgs({
    args,
    options: {
      contract: text,
      config: text,
      ...runtimeOptions,
      out: text,
      zip: text,
      'include-sources': { type: 'boolean', default: false },
    },
  });
  const { contract, config, platform, out, zip, 'include-sources': includeSources } = values;
  if (includeSources && !zip) throw new Error('Use --include-sources with --zip.');
  const runtime = runtimeArguments(values);
  if (runtime) {
    if (out || zip)
      throw new Error('Use --runtime-out separately from full --out and --zip exports.');
    return { contract, config, platform, runtime };
  }
  if (!contract) throw new Error('A local token contract is required: --contract <file>.');
  if (!out && !zip) throw new Error('Provide --out <dir>, --zip <file>, or both.');
  return { contract, config, platform, out, zip, includeSources };
}
