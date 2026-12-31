import type { ComponentProps } from 'react';
import { recipe as shapeRecipe } from '../../generated/recipes/shape';
import { createPart, createRoot } from '../../system/recipe-parts';
import circleMaskUrl from '../rich-icon/internal/circle-mask.svg';
import rectangleMaskUrl from '../rich-icon/internal/rectangle-mask.svg';
import squircleMaskUrl from '../rich-icon/internal/squircle-mask.svg';

const masks = {
  squircle: squircleMaskUrl,
  circle: circleMaskUrl,
  rectangle: rectangleMaskUrl,
} as const;

type ShapeName = keyof typeof masks;
const BaseRoot = createRoot('shape', 'span', 'root', shapeRecipe);
const BaseVector = createPart('shape', 'vector', 'span');

function Vector({
  shape = 'squircle',
  style,
  ...props
}: ComponentProps<typeof BaseVector> & {
  shape?: ShapeName;
}) {
  return (
    <BaseVector
      {...props}
      aria-hidden="true"
      data-sambl-shape-vector={shape}
      style={{
        ...style,
        maskImage: `url("${masks[shape].replaceAll('"', '%22').replaceAll('#', '%23')}")`,
        maskSize: '100% 100%',
        maskRepeat: 'no-repeat',
      }}
    />
  );
}

function Root({
  shape = 'squircle',
  children,
  ...props
}: Omit<ComponentProps<typeof BaseRoot>, 'shape'> & {
  shape?: ShapeName;
}) {
  if (props.asChild)
    return (
      <BaseRoot {...props} shape={shape} data-sambl-shape={shape}>
        {children}
      </BaseRoot>
    );
  return (
    <BaseRoot {...props} shape={shape} data-sambl-shape={shape}>
      <Vector shape={shape} />
      {children}
    </BaseRoot>
  );
}

export const Shape = { Root, Vector };
