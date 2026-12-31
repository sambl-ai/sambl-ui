import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { parseComponentLayerReference } from '../internal/component-layer-reference';
import { getValueByPath, isRecord } from '../internal/json';
import { createIssue } from './issues';

/** Composition links form a DAG independent from the token-reference graph. */
export function collectComponentLayerIssues(contract: TokenContractV1) {
  const issues: TokenContractValidationIssue[] = [];
  const graph = new Map<string, Array<{ path: string; target: string }>>();
  for (const section of ['items', 'shared'] as const) {
    for (const [name, component] of Object.entries(contract.components[section] ?? {})) {
      const source = `components.${section}.${name}`;
      const links: Array<{ path: string; target: string }> = [];
      graph.set(source, links);
      for (const [layer, descriptor] of Object.entries(component.layers)) {
        if (!Object.hasOwn(descriptor, 'extends')) continue;
        const target = parseComponentLayerReference(descriptor.extends);
        const path = `${source}.layers.${layer}.extends`;
        if (!target) {
          issues.push(
            createIssue('EXTENDS_INVALID', path, 'Layer extends must name a complete component'),
          );
        } else if (!isRecord(getValueByPath(contract, target))) {
          issues.push(
            createIssue('REF_NOT_FOUND', path, `Composed component ${target} does not exist`),
          );
        } else links.push({ path, target });
      }
    }
  }
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const visit = (source: string) => {
    if (visited.has(source)) return;
    visiting.add(source);
    for (const { path, target } of graph.get(source) ?? []) {
      if (visiting.has(target))
        issues.push(
          createIssue('CYCLE_DETECTED', path, `Component composition cycle through ${target}`),
        );
      else visit(target);
    }
    visiting.delete(source);
    visited.add(source);
  };
  for (const source of graph.keys()) visit(source);
  return issues;
}
