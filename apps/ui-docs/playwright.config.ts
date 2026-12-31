import { defineConfig, devices } from '@playwright/test';

const port = process.env.SAMBL_UI_REFERENCE_PORT ?? '6029';
const production = process.env.SAMBL_REFERENCE_PRODUCTION === '1';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `${production ? 'pnpm exec vite preview' : 'pnpm generate && pnpm exec vite'} --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
