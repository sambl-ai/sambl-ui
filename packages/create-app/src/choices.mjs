import { on } from 'node:events';
import { clearLine, cursorTo, emitKeypressEvents } from 'node:readline';

// The first option is also the default for unattended runs.
const layouts = { single: 'Single repo', monorepo: 'Monorepo' };
const templates = { tanstack: 'TanStack Start', next: 'Next.js' };

export function validateChoices({ layout, template, packageManager }) {
  if (!Object.keys(layouts).includes(layout))
    throw new Error('Choose --layout single or monorepo.');
  if (!Object.keys(templates).includes(template))
    throw new Error('Choose --template tanstack or next.');
  if (!['pnpm', 'npm', 'yarn', 'bun'].includes(packageManager)) {
    throw new Error('Choose --package-manager pnpm, npm, yarn or bun.');
  }
}

export class Cancelled extends Error {
  constructor() {
    super('Project creation cancelled.');
  }
}

function render(output, title, labels) {
  cursorTo(output, 0);
  clearLine(output, 0);
  output.write(`${title}  ${labels}`);
}

function showChoices(output, { title, options }, selected) {
  const labels = Object.values(options).map(
    (label, index) =>
      `${index === selected ? '›' : ' '} ${label}${index === 0 ? ' (default)' : ''}`,
  );
  render(output, title, labels.join('   '));
}

async function ask(questions, input, output) {
  const answers = {};
  let step = 0;
  let selected = 0;
  emitKeypressEvents(input);
  output.write('↑/↓ choose · Enter confirm · Esc or Ctrl+C cancel\n');
  showChoices(output, questions[step], selected);

  for await (const [, key] of on(input, 'keypress', { close: ['end', 'close'] })) {
    if (key.name === 'escape' || (key.ctrl && ['c', 'd'].includes(key.name))) break;
    const { name, title, options } = questions[step];
    const keys = Object.keys(options);
    if (['up', 'down', 'left', 'right'].includes(key.name)) {
      const delta = key.name === 'up' || key.name === 'left' ? -1 : 1;
      selected = (selected + delta + keys.length) % keys.length;
      showChoices(output, questions[step], selected);
    } else if (key.name === 'return' || key.name === 'enter') {
      answers[name] = keys[selected];
      render(output, title, `${options[keys[selected]]}\n`);
      step++;
      if (step === questions.length) return answers;
      selected = 0;
      showChoices(output, questions[step], selected);
    }
  }
  output.write('\n');
  throw new Cancelled();
}

export async function chooseProject(
  values,
  { input = process.stdin, output = process.stdout, ci = process.env.CI } = {},
) {
  const choices = {
    layout: values.layout ?? Object.keys(layouts)[0],
    template: values.template ?? Object.keys(templates)[0],
    packageManager: values['package-manager'] ?? 'pnpm',
  };
  validateChoices(choices);
  const questions = [
    { name: 'layout', title: 'Repository layout', options: layouts },
    { name: 'template', title: 'Framework', options: templates },
  ].filter(({ name }) => values[name] === undefined);

  const inCI = ci && ci !== 'false' && ci !== '0';
  if (values.silent || inCI || !input.isTTY || !output.isTTY || !questions.length) return choices;
  const wasRaw = input.isRaw;
  input.setRawMode(true);
  try {
    return { ...choices, ...(await ask(questions, input, output)) };
  } finally {
    input.setRawMode(wasRaw);
    input.pause();
  }
}
