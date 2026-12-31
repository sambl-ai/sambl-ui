import { describe, expect, it } from 'vitest';
import { binaryCommand, scriptCommand } from '..';

describe('starter commands', () => {
  it.each([
    ['pnpm', 'pnpm sambl-ui-gen code button'],
    ['npm', 'npx sambl-ui-gen code button'],
    ['yarn', 'yarn sambl-ui-gen code button'],
    ['bun', 'bun sambl-ui-gen code button'],
  ] as const)('uses the selected manager for the Sambl CLI', (manager, expected) => {
    expect(binaryCommand(manager, 'sambl-ui-gen code button')).toBe(expected);
  });

  it('disambiguates Bun built-ins while keeping script shortcuts', () => {
    expect(scriptCommand('bun', 'dev')).toBe('bun dev');
    expect(scriptCommand('bun', 'test')).toBe('bun run test');
    expect(scriptCommand('bun', 'test:coverage')).toBe('bun test:coverage');
    expect(scriptCommand('npm', 'dev')).toBe('npm run dev');
  });

  it.each([
    ['pnpm', 'pnpm build'],
    ['npm', 'npm run build'],
    ['yarn', 'yarn build'],
    ['bun', 'bun run build'],
  ] as const)('uses the selected manager for scripts', (manager, expected) => {
    expect(scriptCommand(manager, 'build')).toBe(expected);
  });
});
