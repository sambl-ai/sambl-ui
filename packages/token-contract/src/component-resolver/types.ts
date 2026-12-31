import type {
  TokenComponentSelection,
  TokenContractValidationIssue,
  TokenLayerStylesByLayer,
} from '../contracts';

export type ComponentSection = 'items' | 'shared';
export type TokenComponentResolution = {
  layers: TokenLayerStylesByLayer;
  issues: TokenContractValidationIssue[];
  matchedRulePaths: string[];
};
export type TokenComponentResolver = (
  componentName: string,
  selection?: TokenComponentSelection,
  section?: ComponentSection,
) => TokenComponentResolution;
