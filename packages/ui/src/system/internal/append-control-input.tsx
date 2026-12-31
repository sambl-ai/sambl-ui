import { type AriaAttributes, Children, cloneElement, isValidElement, type ReactNode } from 'react';

/** Append the native form control inside the slotted element, keeping its props and ref intact. */
export function appendControlInput(children: ReactNode, input: ReactNode, asChild?: boolean) {
  if (!asChild)
    return (
      <>
        {children}
        {input}
      </>
    );
  const child = Children.only(children);
  if (!isValidElement<{ children?: ReactNode }>(child))
    throw new Error('asChild requires one React element.');
  return cloneElement(child, undefined, child.props.children, input);
}

/** Explicit root labels/descriptions also belong to the focusable native control. */
export function nativeControlLabelProps(props: AriaAttributes) {
  const result: AriaAttributes = {};
  for (const key of ['aria-label', 'aria-labelledby', 'aria-describedby'] as const) {
    if (props[key] !== undefined) result[key] = props[key];
  }
  return result;
}
