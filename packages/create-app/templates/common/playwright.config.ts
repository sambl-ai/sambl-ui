import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const manifest: { packageManager: string } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);
const manager = manifest.packageManager.split('@')[0];
const buildCommand =
  manager === 'npm' || manager === 'bun' ? `${manager} run build` : `${manager} build`;
const startCommand = manager === 'npm' ? 'npm start' : `${manager} start`;
const e2ePort = Number(process.env.E2E_PORT ?? '3117');
if (!Number.isInteger(e2ePort) || e2ePort < 1 || e2ePort > 65535)
  throw new Error('E2E_PORT must be a TCP port');

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: { baseURL: `http://127.0.0.1:${e2ePort}`, trace: 'on-first-retry' },
  webServer: {
    command: `${buildCommand} && ${startCommand}`,
    url: `http://127.0.0.1:${e2ePort}`,
    env: { PORT: String(e2ePort), HOST: '127.0.0.1' },
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
