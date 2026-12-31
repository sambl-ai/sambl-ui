import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import { createSamblElement } from '../../../system';

export const Surface = createSamblElement('span');

function splitPaint(values: Record<string, unknown>) {
  const root: Record<string, unknown> = {};
  const surface: Record<string, unknown> = {};
  const outline: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values))
    (key.startsWith('background') ? surface : key.startsWith('stroke') ? outline : root)[key] =
      value;
  return { root, surface, outline };
}

/** Keep background paint masked without clipping an independently styled outline. */
export function splitSurfaceProps<Props extends Record<string, unknown>>(
  props: Props,
  conditions: readonly string[],
): { root: Props; surface: Record<string, unknown>; outline: Record<string, unknown> } {
  const split = splitPaint(props);
  for (const key of ['style', ...conditions]) {
    const value = props[key];
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const group = splitPaint(value as Record<string, unknown>);
    split.root[key] = group.root;
    if (Object.keys(group.surface).length) split.surface[key] = group.surface;
    if (Object.keys(group.outline).length) split.outline[key] = group.outline;
  }
  return { root: split.root as Props, surface: split.surface, outline: split.outline };
}

export function prependSurface(children: ReactNode, surface: ReactNode, asChild?: boolean) {
  if (asChild) {
    const child = Children.only(children);
    if (isValidElement<{ children?: ReactNode }>(child))
      return cloneElement(child, undefined, surface, child.props.children);
  }
  return (
    <>
      {surface}
      {children}
    </>
  );
}
