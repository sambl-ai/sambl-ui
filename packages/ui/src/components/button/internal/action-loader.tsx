import { recipe as loaderRecipe } from '../../../generated/recipes/loader';
import type { ResponsiveValue } from '../../../system';
import { RecipeScope } from '../../../system/recipe-context';
import { useRootRecipe } from '../../../system/recipe-parts';
import { useSamblSystem } from '../../../system/sambl-provider';
import { Loader } from '../../loader';

type ActionIntent = 'brand' | 'neutral' | 'positive' | 'negative' | 'warning' | 'info';
type LoaderTone = 'brand' | 'neutral' | 'absinthe' | 'negroni' | 'prosecco' | 'curacao';

const tones: Record<ActionIntent, LoaderTone> = {
  brand: 'brand',
  neutral: 'neutral',
  positive: 'absinthe',
  negative: 'negroni',
  warning: 'prosecco',
  info: 'curacao',
};

export function actionLoaderTone(
  intent: ResponsiveValue<ActionIntent | undefined>,
): ResponsiveValue<LoaderTone> {
  if (intent && typeof intent === 'object')
    return {
      base: tones[intent.base ?? 'brand'],
      ...Object.fromEntries(
        Object.entries(intent).map(([condition, value]) => [condition, tones[value ?? 'brand']]),
      ),
    };
  return tones[intent ?? 'brand'];
}

export function actionLoaderVariant(
  variant: ResponsiveValue<string | undefined>,
): ResponsiveValue<'tone' | 'on-tone'> {
  const tone = (value: string | undefined) => (!value || value === 'primary' ? 'on-tone' : 'tone');
  return variant && typeof variant === 'object'
    ? {
        base: tone(variant.base),
        ...Object.fromEntries(
          Object.entries(variant).map(([condition, value]) => [condition, tone(value)]),
        ),
      }
    : tone(variant);
}

function mergedAxis<Value extends string>(
  value: ResponsiveValue<Value | undefined> | undefined,
  axis: string,
  props: Record<string, unknown>,
  conditions: readonly string[],
): ResponsiveValue<Value | undefined> | undefined {
  let result = value;
  for (const condition of conditions) {
    const group = props[condition];
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const groupedValue = (group as Record<string, unknown>)[axis];
    if (typeof groupedValue !== 'string') continue;
    result = {
      ...(typeof result === 'string' ? { base: result } : result),
      [condition]: groupedValue as Value,
    };
  }
  return result;
}

/** Match the recipe resolver's precedence for responsive and grouped variant axes. */
export function useActionLoaderAppearance(props: object) {
  const { conditions } = useSamblSystem();
  const values = props as Record<string, unknown>;
  const conditionNames = Object.keys(conditions ?? {});
  const intent = mergedAxis(
    values.intent as ResponsiveValue<ActionIntent | undefined> | undefined,
    'intent',
    values,
    conditionNames,
  );
  const variant = mergedAxis(
    values.variant as ResponsiveValue<string | undefined> | undefined,
    'variant',
    values,
    conditionNames,
  );
  return { tone: actionLoaderTone(intent), variant: actionLoaderVariant(variant) };
}

export function ActionLoader({
  variant,
  tone,
}: {
  variant: ResponsiveValue<'tone' | 'on-tone'>;
  tone: ResponsiveValue<LoaderTone>;
}) {
  const { slots } = useRootRecipe('loader', { variant, tone }, loaderRecipe);
  return (
    <RecipeScope name="loader" slots={slots}>
      <span className={slots.root} data-sambl-root="loader">
        <Loader.Track />
        <Loader.Indicator />
      </span>
    </RecipeScope>
  );
}
