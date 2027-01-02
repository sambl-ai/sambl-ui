import assert from 'node:assert/strict';
import test from 'node:test';
import { isShellCommand, managerCommand } from '../src/package-manager-commands.ts';

const commands = `cd my-app
pnpm dev
pnpm build
pnpm test
pnpm playwright install chromium
pnpm test:e2e
pnpm hooks:install
pnpm sambl-ui-gen code button --json
pnpm sambl-ui-config typegen && pnpm tsc --noEmit`;

test('distinguishes project scripts, built-in commands and installed binaries', () => {
  assert.equal(managerCommand(commands, 'pnpm'), commands);
  assert.equal(
    managerCommand(commands, 'npm'),
    `cd my-app
npm run dev
npm run build
npm test
npx playwright install chromium
npm run test:e2e
npm run hooks:install
npx sambl-ui-gen code button --json
npx sambl-ui-config typegen && npx tsc --noEmit`,
  );
  assert.equal(managerCommand(commands, 'yarn'), commands.replaceAll('pnpm', 'yarn'));
  assert.equal(
    managerCommand(commands, 'bun'),
    `cd my-app
bun dev
bun run build
bun run test
bun playwright install chromium
bun test:e2e
bun hooks:install
bun sambl-ui-gen code button --json
bun sambl-ui-config typegen && bun tsc --noEmit`,
  );
});

test('keeps the chosen package manager for the generated project as well as the launcher', () => {
  const start = 'pnpm create @sambl/app my-app --template next';
  for (const manager of ['npm', 'yarn', 'bun']) {
    const launcher =
      manager === 'npm'
        ? 'npx @sambl/create-app'
        : manager === 'bun'
          ? 'bunx @sambl/create-app'
          : `${manager} create @sambl/app`;
    const expected = `${launcher} my-app --template next --package-manager ${manager}`;
    assert.equal(managerCommand(start, manager), expected);
    assert.equal(managerCommand(`${start} --package-manager pnpm`, manager), expected);
    assert.equal(isShellCommand(expected), true);
  }
});

test('keeps the latest wizard, silent mode and help valid on all launcher tabs', () => {
  const source = 'pnpm dlx @sambl/create-app@latest';
  for (const [manager, launcher] of Object.entries({
    pnpm: 'pnpm dlx',
    npm: 'npx',
    yarn: 'yarn dlx',
    bun: 'bunx',
  })) {
    const command = `${launcher} @sambl/create-app@latest`;
    const choice = manager === 'pnpm' ? '' : ` --package-manager ${manager}`;
    assert.equal(managerCommand(source, manager), command + choice);
    for (const args of ['my-app', 'my-app --silent --no-install']) {
      assert.equal(managerCommand(`${source} ${args}`, manager), `${command} ${args}${choice}`);
    }
    for (const flag of ['--help', '-h', '--version', '-v']) {
      assert.equal(managerCommand(`${source} ${flag}`, manager), `${command} ${flag}`);
    }
  }
});
