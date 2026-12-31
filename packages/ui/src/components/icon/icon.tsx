import { ark } from '@ark-ui/react/factory';
import { type ComponentPropsWithRef, isValidElement, useId } from 'react';
import { createSamblElement, type SamblComponent } from '../../system';
import type { IconOwnProps, IconProps } from './icon.types';

function Svg({
  intrinsicWidth,
  intrinsicHeight,
  ...props
}: ComponentPropsWithRef<'svg'> & {
  intrinsicWidth: number | string;
  intrinsicHeight: number | string;
  asChild?: boolean;
}) {
  return <ark.svg {...props} width={intrinsicWidth} height={intrinsicHeight} />;
}
const StyledSvg = createSamblElement(Svg);

function intrinsicDimension(
  value: IconProps['width'] | IconProps['height'],
  size: IconProps['size'],
): number | string {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (size && typeof size === 'object') return size.base ?? '1em';
  return size ?? '1em';
}

function IconRoot({ children, className, height, ref, size, title, width, ...props }: IconProps) {
  const titleId = useId();
  const interactive =
    props.as === 'a' ||
    props.as === 'button' ||
    (props.asChild &&
      isValidElement(children) &&
      (children.type === 'a' || children.type === 'button'));
  const named = Boolean(title || props['aria-label'] || props['aria-labelledby']);
  const embedTitle = Boolean(title && !props.asChild && (!props.as || props.as === 'svg'));
  return (
    <StyledSvg
      {...props}
      ref={ref}
      width={width ?? size}
      height={height ?? size}
      intrinsicWidth={intrinsicDimension(width, size)}
      intrinsicHeight={intrinsicDimension(height, size)}
      className={className}
      aria-hidden={props['aria-hidden'] ?? (named || interactive ? undefined : true)}
      aria-label={title && !embedTitle ? (props['aria-label'] ?? title) : props['aria-label']}
      aria-labelledby={embedTitle ? titleId : props['aria-labelledby']}
      role={props.role ?? (named && !interactive ? 'img' : undefined)}
      focusable={props.focusable ?? 'false'}
    >
      {props.asChild ? (
        children
      ) : (
        <>
          {embedTitle && <title id={titleId}>{title}</title>}
          {children}
        </>
      )}
    </StyledSvg>
  );
}

export const Icon = IconRoot as SamblComponent<'svg', IconOwnProps>;
