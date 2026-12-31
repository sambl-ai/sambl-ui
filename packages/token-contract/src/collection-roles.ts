import type { TokenContractV1, TokenModeCollectionDefinition } from './contracts';

const collectionForRole = (
  contract: TokenContractV1,
  role: NonNullable<TokenModeCollectionDefinition['role']>,
): string | undefined => {
  const collections = Object.entries(contract.modeCollections);
  const explicit = collections.find(([, definition]) => definition.role === role)?.[0];
  if (explicit || collections.some(([, definition]) => definition.role !== undefined))
    return explicit;
  return role === 'platform'
    ? collections.find(([name]) => name === 'platform')?.[0]
    : collections.find(([, definition]) => definition.media !== undefined)?.[0];
};

/** Resolve the active role, with legacy inference only on contracts without explicit roles. */
export const getMediaCollection = (contract: TokenContractV1): string | undefined =>
  collectionForRole(contract, 'media');

export const getPlatformCollection = (contract: TokenContractV1): string | undefined =>
  collectionForRole(contract, 'platform');
