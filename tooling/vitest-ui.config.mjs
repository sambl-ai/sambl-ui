// Run from each package root so its tests use the installed package dependencies.
export default {
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html', 'json-summary', 'lcov'],
      // Measure executable source only. The include mask already omits JSON,
      // images, fonts, and other assets; keep it narrow as new assets are added.
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/__tests__/**',
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/**/*.types.ts',
        // Recipes and style-system modules are compiler output. Their source
        // generators are covered in ui-config and token-contract.
        'src/generated/**/*.{ts,tsx}',
        // Executable CLI modules and generated icon components remain measured.
      ],
    },
  },
};
