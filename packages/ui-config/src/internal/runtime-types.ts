import type { UiConfigCompilation } from '../types';

/** TypeScript sees every option from the selected platform, independent of runtime pruning. */
export function runtimeTypes(result: UiConfigCompilation) {
  return ['sambl/recipe-types.ts', 'sambl/style-types.ts']
    .map((file) =>
      result.files[file].replace("import '@sambl/ui';", "import type {} from '@sambl/ui';"),
    )
    .join('\n');
}
