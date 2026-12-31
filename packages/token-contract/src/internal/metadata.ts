import type { TokenContractV1 } from '../contracts';
import { isRecord } from './json';

/** Figma-specific overrides now belong to the apply target, not saved token data. */
export const removeLegacyFigmaVariableScopes = (contract: TokenContractV1): void => {
  const metadata = contract.metadata;
  if (!isRecord(metadata) || !Object.hasOwn(metadata, 'figmaVariableScopes')) return;
  Reflect.deleteProperty(metadata, 'figmaVariableScopes');
  if (Object.keys(metadata).length === 0) delete contract.metadata;
};
