import type {
  TokenCompileCollectionPlan,
  TokenCompileComponentStyleBindingPlan,
  TokenCompileComponentTypographyBindingPlan,
  TokenCompileEffectStylePlan,
  TokenCompileLayoutGridStylePlan,
  TokenCompilePaintStylePlan,
  TokenCompileTextStylePlan,
  TokenCompileVariablePlan,
  TokenFigmaBindingManifest,
} from '../contracts';

export type TokenCompileApplyDelta = {
  collectionsPlan: TokenCompileCollectionPlan[];
  componentStyleBindingsPlan: TokenCompileComponentStyleBindingPlan[];
  componentTypographyBindingsPlan: TokenCompileComponentTypographyBindingPlan[];
  effectStylesPlan: TokenCompileEffectStylePlan[];
  layoutGridStylesPlan: TokenCompileLayoutGridStylePlan[];
  paintStylesPlan: TokenCompilePaintStylePlan[];
  textStylesPlan: TokenCompileTextStylePlan[];
  variablesPlan: TokenCompileVariablePlan[];
};

/**
 * The compiler intentionally keeps every desired operation. A manifest only
 * records Figma identities and cannot prove that native values still match.
 */
export const selectTokenCompileApplyDelta = (
  plans: TokenCompileApplyDelta,
  _existingManifest?: TokenFigmaBindingManifest,
): TokenCompileApplyDelta => plans;
