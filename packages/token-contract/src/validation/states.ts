import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';

const createIssue = (
  code: TokenContractValidationIssue['code'],
  path: string,
  message: string,
): TokenContractValidationIssue => ({
  code,
  message,
  path,
  severity: 'error',
});

export const collectStateIssues = (contract: TokenContractV1): TokenContractValidationIssue[] => {
  const issues: TokenContractValidationIssue[] = [];
  for (const [componentName, component] of Object.entries(contract.components.items)) {
    if (!component.states || component.dimensions !== undefined) {
      continue;
    }

    if (!contract.components.stateSchema) {
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          'components.stateSchema',
          'components.stateSchema is required when component states are used',
        ),
      );
      continue;
    }

    for (const selector of Object.keys(component.states)) {
      for (const pair of selector.split('|')) {
        const [group, value] = pair.split('=');
        if (!group || !value || !contract.components.stateSchema.groups[group]?.values[value]) {
          issues.push(
            createIssue(
              'SCHEMA_INVALID',
              `components.items.${componentName}.states.${selector}`,
              `Unknown state selector ${pair}`,
            ),
          );
        }
      }
    }
  }
  return issues;
};
