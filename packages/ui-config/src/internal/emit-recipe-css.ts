import type { TokenContractValidationIssue } from '@sambl/token-contract';
import { json } from './json';
import { compileRecipeCss, type RecipeConditionMap } from './recipe-css';
import type { PandaSlotRecipe } from './recipes';

export function emitRecipeCssFiles(
  recipes: Record<string, PandaSlotRecipe>,
  conditions: RecipeConditionMap,
) {
  const files: Record<string, string> = {};
  const exports: string[] = [];
  const diagnostics: TokenContractValidationIssue[] = [];
  for (const [exportName, recipe] of Object.entries(recipes)) {
    const { diagnostics: issues, ...css } = compileRecipeCss(recipe, conditions);
    for (const message of issues)
      diagnostics.push({
        code: 'SCHEMA_INVALID',
        path: `config.components.${recipe.className}`,
        message,
        severity: 'error',
      });
    files[`sambl/recipe-css/${recipe.className}.ts`] =
      `// Generated native CSS templates for responsive recipe variants.\nexport const css = ${json(css).trimEnd()} as const;\n`;
    exports.push(`export { css as ${exportName} } from './${recipe.className}';`);
  }
  files['sambl/recipe-css/index.ts'] = `${exports.join('\n')}\n`;
  return { files, diagnostics };
}
