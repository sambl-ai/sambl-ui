import {
  cloneElement,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

function block(event: SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}
function blockKey(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') block(event);
}
const blocked = {
  'data-disabled': '',
  tabIndex: -1,
  onClickCapture: block,
  onClick: block,
  onAuxClickCapture: block,
  onDoubleClickCapture: block,
  onPointerDownCapture: block,
  onPointerUpCapture: block,
  onMouseDownCapture: block,
  onMouseUpCapture: block,
  onKeyDownCapture: blockKey,
  onKeyUpCapture: blockKey,
  onKeyDown: blockKey,
  onKeyUp: blockKey,
};
export function actionGuard(
  disabled: boolean,
  loading: boolean | undefined,
  child: ReactNode,
  loader: ReactNode,
  nativeLink: boolean,
) {
  if (!disabled) return { guard: {}, child };
  return {
    guard: nativeLink ? { ...blocked, href: undefined, role: 'link' } : blocked,
    child: isValidElement<Record<string, unknown>>(child)
      ? cloneElement(child, {
          ...blocked,
          ...(child.type === 'button' ? { disabled: true } : {}),
          ...(child.type === 'a' ? { href: undefined, role: child.props.role ?? 'link' } : {}),
          ...(loading ? { children: loader } : {}),
        })
      : child,
  };
}
