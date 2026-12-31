import {
  compileTokenContractPreview as compilePreview,
  type TokenContractPreviewInput,
} from '../compile';
import type { TokenCompilePreviewResult } from '../contracts';
import type { CreateTokenContractPreviewInput } from './agent.types';
export const createTokenContractPreviewInput = (
  input: CreateTokenContractPreviewInput,
): TokenContractPreviewInput => {
  return {
    contract: input.contract,
    existingManifest: input.existingManifest,
    options: input.options,
  };
};

export const compileTokenContractPreview = (
  input: TokenContractPreviewInput,
): TokenCompilePreviewResult => {
  return compilePreview(input);
};
