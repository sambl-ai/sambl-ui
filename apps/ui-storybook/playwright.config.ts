import { defineConfig, devices } from '@playwright/test';

const port = process.env.SAMBL_UI_DOCS_PORT ?? '6006';
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm exec storybook dev --port ${port} --host 127.0.0.1 --no-open`,
    url: `${baseURL}/iframe.html?id=components-foundation--catalog&viewMode=story`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
