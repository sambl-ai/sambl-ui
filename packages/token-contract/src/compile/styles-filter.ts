import type {
  TokenCompileComponentStyleBindingPlan,
  TokenCompileComponentTypographyBindingPlan,
  TokenCompileEffectStylePlan,
  TokenCompileLayoutGridStylePlan,
  TokenCompilePaintStylePlan,
  TokenCompileTextStylePlan,
} from '../contracts';
import type { StylePlans } from './styles.types';

type StylePlan =
  | TokenCompileEffectStylePlan
  | TokenCompileLayoutGridStylePlan
  | TokenCompilePaintStylePlan
  | TokenCompileTextStylePlan;

const matchesChangedPath = (path: string, changedPaths?: readonly string[]): boolean => {
  if (!changedPaths || changedPaths.length === 0) return true;
  return changedPaths.some(
    (changedPath) =>
      path === changedPath ||
      path.startsWith(`${changedPath}.`) ||
      changedPath.startsWith(`${path}.`),
  );
};

const filterStylePlans = <T extends StylePlan>(
  plans: T[],
  requiredStylePaths: ReadonlySet<string>,
  changedPaths?: readonly string[],
): T[] =>
  plans.filter(
    (plan) =>
      requiredStylePaths.has(plan.stylePath) ||
      matchesChangedPath(plan.tokenPath, changedPaths) ||
      plan.dependencyPaths.some((path) => matchesChangedPath(path, changedPaths)),
  );

const collectRequiredStylePaths = (
  stylePlans: StylePlans,
  changedPaths?: readonly string[],
): ReadonlySet<string> =>
  new Set(
    [...stylePlans.componentStyleBindingsPlan, ...stylePlans.componentTypographyBindingsPlan]
      .filter((plan) => matchesChangedPath(plan.tokenPath, changedPaths))
      .map((plan) => plan.stylePath),
  );

const filterComponentBindings = <
  T extends TokenCompileComponentStyleBindingPlan | TokenCompileComponentTypographyBindingPlan,
>(
  plans: T[],
  includedStylePaths: ReadonlySet<string>,
  changedPaths?: readonly string[],
): T[] =>
  plans.filter(
    (plan) =>
      matchesChangedPath(plan.tokenPath, changedPaths) ||
      matchesChangedPath(plan.stylePath, changedPaths) ||
      includedStylePaths.has(plan.stylePath),
  );

export const filterStylePlansByChangedPaths = (
  stylePlans: StylePlans,
  changedPaths?: readonly string[],
): StylePlans => {
  const requiredStylePaths = collectRequiredStylePaths(stylePlans, changedPaths);
  const textStylesPlan = filterStylePlans(
    stylePlans.textStylesPlan,
    requiredStylePaths,
    changedPaths,
  );
  const paintStylesPlan = filterStylePlans(
    stylePlans.paintStylesPlan,
    requiredStylePaths,
    changedPaths,
  );
  const effectStylesPlan = filterStylePlans(
    stylePlans.effectStylesPlan,
    requiredStylePaths,
    changedPaths,
  );
  const layoutGridStylesPlan = filterStylePlans(
    stylePlans.layoutGridStylesPlan,
    requiredStylePaths,
    changedPaths,
  );
  const includedStylePaths = new Set(
    [...textStylesPlan, ...paintStylesPlan, ...effectStylesPlan, ...layoutGridStylesPlan].map(
      (plan) => plan.stylePath,
    ),
  );

  return {
    componentStyleBindingsPlan: filterComponentBindings(
      stylePlans.componentStyleBindingsPlan,
      includedStylePaths,
      changedPaths,
    ),
    componentTypographyBindingsPlan: filterComponentBindings(
      stylePlans.componentTypographyBindingsPlan,
      includedStylePaths,
      changedPaths,
    ),
    effectStylesPlan,
    layoutGridStylesPlan,
    paintStylesPlan,
    textStylesPlan,
  };
};
