import type { TokenFigmaBindingManifest } from '../contracts';
import type { StylePlans } from './styles.types';

export const attachExistingStyleBindings = (
  plans: StylePlans,
  manifest?: TokenFigmaBindingManifest,
): StylePlans => {
  if (!manifest) return plans;

  return {
    componentStyleBindingsPlan: plans.componentStyleBindingsPlan.map((plan) => ({
      ...plan,
      existingNodeIds: manifest.componentStyleBindings?.[plan.operationId]?.appliedNodeIds,
    })),
    componentTypographyBindingsPlan: plans.componentTypographyBindingsPlan.map((plan) => ({
      ...plan,
      existingNodeIds: manifest.componentTypographyBindings?.[plan.operationId]?.appliedNodeIds,
    })),
    effectStylesPlan: plans.effectStylesPlan.map((plan) => ({
      ...plan,
      existingEffectStyleId: manifest.effectStyles?.[plan.stylePath]?.figmaStyleId,
    })),
    layoutGridStylesPlan: plans.layoutGridStylesPlan.map((plan) => ({
      ...plan,
      existingLayoutGridStyleId: manifest.layoutGridStyles?.[plan.stylePath]?.figmaStyleId,
    })),
    paintStylesPlan: plans.paintStylesPlan.map((plan) => ({
      ...plan,
      existingPaintStyleId: manifest.paintStyles?.[plan.stylePath]?.figmaStyleId,
    })),
    textStylesPlan: plans.textStylesPlan.map((plan) => ({
      ...plan,
      existingTextStyleId: manifest.textStyles[plan.stylePath]?.figmaTextStyleId,
    })),
  };
};
