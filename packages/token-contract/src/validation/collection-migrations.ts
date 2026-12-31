import type { TokenContractV1, TokenContractValidationIssue } from '../contracts';
import { isRecord } from '../internal/json';
import { createIssue } from './issues';

export const collectCollectionMigrationIssues = (
  contract: TokenContractV1,
): TokenContractValidationIssue[] => {
  const migrations = contract.metadata?.collectionMigrations;
  if (migrations === undefined) return [];
  const path = 'metadata.collectionMigrations';
  if (!isRecord(migrations))
    return [createIssue('SCHEMA_INVALID', path, 'Collection migrations must be an object')];
  return Object.entries(migrations).flatMap(([name, migration]) => {
    if (name === 'core' || name === 'semantic')
      return [
        createIssue('SCHEMA_INVALID', `${path}.${name}`, 'Reserved collections cannot migrate'),
      ];
    if (
      !isRecord(migration) ||
      typeof migration.sourceMode !== 'string' ||
      !migration.sourceMode.trim() ||
      migration.targetCollection !== 'core'
    )
      return [
        createIssue('SCHEMA_INVALID', `${path}.${name}`, 'Expected a source mode and core target'),
      ];
    return [];
  });
};
