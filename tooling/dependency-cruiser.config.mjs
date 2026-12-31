export default {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: {
        circular: true,
        // Panda declarations and TanStack's generated Register augmentations refer back to types.
        // Handwritten type cycles remain forbidden; runtime cycles are checked separately below.
        viaOnly: { pathNot: '(^|/)(styled-system/|routeTree\\.gen\\.ts$)' },
      },
    },
    {
      name: 'no-circular-runtime',
      severity: 'error',
      from: {},
      to: { circular: true, viaOnly: { dependencyTypesNot: ['type-only'] } },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Include source graphs, not temporary consumer bundles produced by smoke tests.
    exclude: { path: '(^|/)(dist|plugin-dist|\\.output|\\.tanstack|\\.temp)(/|$)' },
    tsPreCompilationDeps: 'specify',
    combinedDependencies: true,
    preserveSymlinks: false,
  },
};
