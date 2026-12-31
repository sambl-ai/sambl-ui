import type { ComponentProps } from 'react';
import { recipe as loaderRecipe } from '../../generated/recipes/loader';
import { createPart, createRoot } from '../../system/recipe-parts';

const IndicatorPart = createPart('loader', 'indicator', 'span');
const TrackPart = createPart('loader', 'track', 'span');

function Track(props: ComponentProps<typeof TrackPart>) {
  const { children, ...nativeProps } = props;
  if (nativeProps.asChild) return <TrackPart {...nativeProps}>{children}</TrackPart>;
  return (
    <TrackPart {...nativeProps}>
      <svg aria-hidden="true" focusable="false">
        <circle
          cx="50%"
          cy="50%"
          style={{ r: 'calc(50% - var(--sambl-loader-stroke-width) / 2)' }}
          vectorEffect="non-scaling-stroke"
          fill="none"
          stroke="currentColor"
        />
      </svg>
      {children}
    </TrackPart>
  );
}

function Indicator(props: ComponentProps<typeof IndicatorPart>) {
  const { children, ...nativeProps } = props;
  if (nativeProps.asChild) return <IndicatorPart {...nativeProps}>{children}</IndicatorPart>;
  return (
    <IndicatorPart {...nativeProps}>
      <svg aria-hidden="true" focusable="false">
        <circle
          cx="50%"
          cy="50%"
          style={{ r: 'calc(50% - var(--sambl-loader-stroke-width) / 2)' }}
          vectorEffect="non-scaling-stroke"
          pathLength="100"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeDasharray="25 75"
        />
      </svg>
      {children}
    </IndicatorPart>
  );
}

export const Loader = {
  Root: createRoot('loader', 'span', 'root', loaderRecipe),
  Track,
  Indicator,
};
