import {
  isComponentCategoryId,
  parseComponentCategoryReference,
  UNSORTED_CATEGORY_ID,
} from '../component-categories';
import type { TokenComponentsSection, TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { createIssue } from './issues';

const hasName = (value: unknown) => typeof value === 'string' && value.trim().length > 0;

function checkRegistry(categories: TokenComponentsSection['categories']) {
  const issues: TokenContractValidationIssue[] = [];
  if (categories === undefined) return issues;
  if (!isRecord(categories))
    return [createIssue('SCHEMA_INVALID', 'components.categories', 'Expected a category registry')];
  if (!Object.hasOwn(categories, UNSORTED_CATEGORY_ID))
    issues.push(
      createIssue(
        'SCHEMA_INVALID',
        'components.categories',
        'The reserved Unsorted category is required',
      ),
    );
  const used = new Set<number>();
  for (const [id, category] of Object.entries(categories)) {
    const path = `components.categories.${id}`;
    if (!isComponentCategoryId(id))
      issues.push(createIssue('SCHEMA_INVALID', path, 'Expected an unprefixed category ID'));
    if (!isRecord(category) || !hasName(category.name))
      issues.push(
        createIssue('SCHEMA_INVALID', `${path}.name`, 'Expected a nonempty category name'),
      );
    const order = category?.order;
    if (!Number.isSafeInteger(order) || order < 1 || used.has(order))
      issues.push(
        createIssue(
          'SCHEMA_INVALID',
          `${path}.order`,
          'Use a unique positive integer for the category order',
        ),
      );
    used.add(order);
  }
  return issues;
}

export function collectComponentCategoryIssues(components: TokenComponentsSection) {
  const issues = checkRegistry(components.categories);
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of Object.entries(components[section] ?? {})) {
      const path = `components.${section}.${name}`;
      const id = parseComponentCategoryReference(component.category);
      if (
        component.category !== undefined &&
        (!id || !Object.hasOwn(components.categories ?? {}, id))
      )
        issues.push(
          createIssue(
            'REF_NOT_FOUND',
            `${path}.category`,
            'Use categoryID:<id> for an existing entry in components.categories',
          ),
        );
      for (const [layer, descriptor] of Object.entries(component.layers)) {
        if (descriptor.figmaNaming !== undefined && !hasName(descriptor.figmaNaming))
          issues.push(
            createIssue(
              'SCHEMA_INVALID',
              `${path}.layers.${layer}.figmaNaming`,
              'Set a nonempty Figma name or omit it to use the default',
            ),
          );
      }
    }
  }
  return issues;
}
