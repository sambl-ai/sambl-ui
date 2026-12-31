import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, 'e2e/**'],
    coverage: {
      provider: 'v8',
      thresholds: { lines: 85, statements: 85, branches: 85, functions: 85 },
      reporter: ['text-summary', 'html', 'json-summary', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', '**/*.d.ts', 'src/routeTree.gen.ts', 'src/sambl-config.ts'],
    },
  },
});
