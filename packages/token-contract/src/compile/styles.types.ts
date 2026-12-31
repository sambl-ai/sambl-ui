import type {
  TokenCompileComponentStyleBindingPlan,
  TokenCompileComponentTypographyBindingPlan,
  TokenCompileEffectStylePlan,
  TokenCompileLayoutGridStylePlan,
  TokenCompilePaintStylePlan,
  TokenCompileTextStylePlan,
} from '../contracts';

export type StylePlans = {
  componentStyleBindingsPlan: TokenCompileComponentStyleBindingPlan[];
  componentTypographyBindingsPlan: TokenCompileComponentTypographyBindingPlan[];
  effectStylesPlan: TokenCompileEffectStylePlan[];
  layoutGridStylesPlan: TokenCompileLayoutGridStylePlan[];
  paintStylesPlan: TokenCompilePaintStylePlan[];
  textStylesPlan: TokenCompileTextStylePlan[];
};
