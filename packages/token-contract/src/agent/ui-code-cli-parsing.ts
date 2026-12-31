import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { migrateComponentCategories } from '../migration';
import { validateTokenContract } from '../validation';
import type {
  UiCodeApiManifest,
  UiCodeComponentSection,
  UiCodeReferenceSnapshot,
} from './ui-code-reference';
import { runtimeCommand } from './ui-code-runtime';

export class InvalidContractError extends Error {
  constructor(
    message: string,
    readonly path?: string,
  ) {
    super(path ? `${path}: ${message}` : message);
  }
}

export function parseContract(source: unknown): TokenContractV1 {
  const value = isRecord(source) && 'contract' in source ? source.contract : source;
  if (
    !isRecord(value) ||
    value.schemaVersion !== 1 ||
    !isRecord(value.components) ||
    !isRecord(value.components.items) ||
    !isRecord(value.semantic) ||
    !isRecord(value.core) ||
    !isRecord(value.modeCollections)
  ) {
    throw new InvalidContractError('Expected a complete Token Contract v1.');
  }
  const contract = { ...(value as TokenContractV1) };
  let issue: TokenContractValidationIssue | undefined;
  try {
    contract.components = migrateComponentCategories(contract.components);
    issue = validateTokenContract(contract).issues.find((entry) => entry.severity === 'error');
  } catch {
    throw new InvalidContractError(
      'Malformed Token Contract v1. Check the exported project structure.',
    );
  }
  if (issue) throw new InvalidContractError(issue.message, issue.path);
  return contract;
}

export const addPartProp = (
  partProps: Record<string, Record<string, string>>,
  value: string,
): void => {
  const match = value.match(/^([A-Z][a-zA-Z0-9]*)\.([a-zA-Z][a-zA-Z0-9-]*)=(.+)$/);
  if (!match?.[1] || !match[2] || !match[3])
    throw new Error(`Invalid --part-prop ${value}; expected Part.key=value.`);
  partProps[match[1]] ??= {};
  partProps[match[1]][match[2]] = match[3];
};

export const parsePair = (
  value: string,
  flag: '--set' | '--input' | '--prop',
): [string, string] => {
  const divider = value.indexOf('=');
  const key = value.slice(0, divider);
  const entry = value.slice(divider + 1);
  if (
    divider < 1 ||
    (!entry && !(flag === '--input' && key === 'alt')) ||
    !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key)
  ) {
    throw new Error(`Invalid ${flag} ${value}; expected key=value.`);
  }
  return [key, entry];
};

export const isReferenceSnapshot = (value: unknown): value is UiCodeReferenceSnapshot =>
  typeof value === 'object' &&
  value !== null &&
  'kind' in value &&
  value.kind === 'sambl-ui-code-reference' &&
  'schemaVersion' in value &&
  value.schemaVersion === 1 &&
  'components' in value &&
  Array.isArray(value.components);

export const isApiManifest = (value: unknown): value is UiCodeApiManifest =>
  typeof value === 'object' &&
  value !== null &&
  'schemaVersion' in value &&
  value.schemaVersion === 1 &&
  'components' in value &&
  typeof value.components === 'object' &&
  value.components !== null;

/** Repeated --part flags accumulate. Other flags describe a single value per key. */
export function rememberOption(seen: Map<string, string>, flag: string, value: string) {
  if (flag === '--part') return;
  const keyed = ['--input', '--set', '--prop', '--part-prop'].includes(flag);
  const key = keyed ? `${flag} ${value.split('=', 1)[0]}` : flag;
  if (seen.has(key) && seen.get(key) !== value)
    throw new Error(`Conflicting values for ${key}. Supply a single value.`);
  seen.set(key, value);
}

export type CliOptions = {
  command: string;
  name?: string;
  contract?: string;
  reference?: string;
  apiManifest?: string;
  uiVersion?: string;
  out?: string;
  query?: string;
  section?: UiCodeComponentSection;
  size?: string;
  parts: string[];
  inputs: Record<string, string>;
  props: Record<string, string>;
  partProps: Record<string, Record<string, string>>;
  dimensions: Record<string, string>;
  json: boolean;
};

export const help = `sambl-ui-gen <list|show|code|export|project> [component] [options]

Source: --contract <contract.json> or --reference <ui-code-reference.json>.
Without a source, the bundled starter contract is used.
Commands:
  project --help              Create, validate, preview or apply local token changes.
  list [--query text]          Find component names and available axes.
  show <name>                 Compact component contract, anatomy and relations.
  code <name> [--size 400] [--set axis=value] [--prop key=value] [--part-prop Part.key=value] [--part AddonStart] [--input key=value]
              [--api-manifest file]
                              Generate JSX with checked contract values.
  export [--out file]         Export deterministic schemaVersion 1 reference JSON.

Options: --section items|shared|library, --ui-version <version>, --json, --help.
Repeat --part for slots. Repeat --set, --input, --prop and --part-prop for different keys.
Use code slider --input example=controlled --input value=20,80 --input step=5.
Use code field --input example=search --input loading=true, or --input example=password.
Use --input label=false to hide the label. Add --part Input.AddonEnd to a basic field.
Use --input example=masked for AA-9999 (A letter, 9 digit) or example=currency on input, inline-input or textarea.
Use --input example=unit on input, inline-input, textarea or field. Choose start, end or inline with --prop symbolPlacement on editors.
Use code input, inline-input or textarea with --input example=unit-render-props --input unit=pound --input unitDisplay=long to choose the Intl unit and spelling.
Use --input example=currency-render-props --input currency=EUR --input currencyDisplay=name to choose the Intl currency and display.
Use code icon --input example=packs for both sets, mono or color for a single @sambl/icons subpath, or project for a generated ./icons module.
Use code tab-bar --input example=icons-horizontal or --input example=icons-vertical for icon and label layout.
Use code link --input router=next or --input router=tanstack to keep navigation on the router Link.
The API manifest is generated from @sambl/ui public compound exports. Include it
when exporting a portable artifact to enable verified code generation from --reference.
Set editor states on Root with --prop disabled=true, --prop showMask=true or --prop aria-invalid=true.
Hover and press are real interactions.

Use code <name> --json for the snippet's @sambl/ui imports in data.runtime.components.
For Vite, add samblUi() from @sambl/ui-config/vite to plugins in vite.config.ts.
Pass config from @sambl/ui-config/web to SamblProvider. Vite selects recipes and generates
the full project types in dev and before build. With no project files it uses web defaults.
  import { SamblProvider } from '@sambl/ui'
  import config from '@sambl/ui-config/web'
  <SamblProvider config={config}><App /></SamblProvider>

In Next.js wrap next.config with withSamblUi() from @sambl/ui-config/next.
Import the generated sambl-config module in a client provider.
To import source JSON and generate types in a project with @sambl/ui-config, run:
  pnpm sambl-ui-config init ./project.zip
The same command accepts a contract or config JSON. To create only a contract, use:
  pnpm sambl-ui-gen project create --out sambl.contract.json
For CI that runs TypeScript before Vite, generate the declarations first.
  pnpm sambl-ui-config typegen

For other bundlers, adjust --entry to your app's JS/TS entry. Repeat it for multiple entries.
For the starter contract on web, run the command in data.runtime.command.
  ${runtimeCommand}
To select components explicitly, list all the imports your app uses.
  pnpm sambl-ui-config --components Button,Icon --platform web --runtime-out ./src/sambl-config.ts
For a project, add --contract <project.json> and set --platform to your target.
Import the generated config in place of @sambl/ui-config/web and pass it to SamblProvider.
`;

const takeValue = (args: string[], index: number, flag: string): string => {
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value.\n${help}`);
  return value;
};

const parseSection = (value: string): UiCodeComponentSection => {
  if (value === 'items' || value === 'shared' || value === 'library') return value;
  throw new Error(`Invalid section ${value}. Choose items, shared or library.`);
};

export const parseArgs = (args: string[]): CliOptions => {
  const command = args[0] ?? 'help';
  if (!['list', 'show', 'code', 'export', 'help', '--help', '-h'].includes(command))
    throw new Error(`Unknown command ${command}.\n${help}`);
  if (command === '-h' || command === '--help') return parseArgs([]);
  const options: CliOptions = {
    command,
    dimensions: {},
    parts: [],
    inputs: {},
    props: {},
    partProps: {},
    json: false,
  };
  const seen = new Map<string, string>();
  for (let index = 1; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') return { ...options, command: 'help' };
    if (arg === '--json') {
      options.json = true;
      continue;
    }
    if (!arg?.startsWith('--')) {
      if (options.name) throw new Error(`Unexpected argument ${arg}.\n${help}`);
      options.name = arg;
      continue;
    }
    const value = takeValue(args, index, arg);
    index += 1;
    rememberOption(seen, arg, value);
    switch (arg) {
      case '--contract':
        options.contract = value;
        break;
      case '--reference':
        options.reference = value;
        break;
      case '--api-manifest':
        options.apiManifest = value;
        break;
      case '--ui-version':
        options.uiVersion = value;
        break;
      case '--out':
        options.out = value;
        break;
      case '--query':
        options.query = value;
        break;
      case '--section':
        options.section = parseSection(value);
        break;
      case '--size':
        options.size = value;
        break;
      case '--part':
        options.parts.push(value);
        break;
      case '--set': {
        const [key, entry] = parsePair(value, '--set');
        options.dimensions[key] = entry;
        break;
      }
      case '--input': {
        const [key, entry] = parsePair(value, '--input');
        options.inputs[key] = entry;
        break;
      }
      case '--prop': {
        const [key, entry] = parsePair(value, '--prop');
        options.props[key] = entry;
        break;
      }
      case '--part-prop': {
        addPartProp(options.partProps, value);
        break;
      }
      default:
        throw new Error(`Unknown option ${arg}.\n${help}`);
    }
  }
  if (options.contract && options.reference) {
    throw new Error('Choose either --contract or --reference.');
  }
  return options;
};
