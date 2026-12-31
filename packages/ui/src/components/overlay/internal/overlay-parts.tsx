import type { ElementType } from 'react';
import { createSamblElement, type SamblElementProps } from '../../../system';
import { createPart } from '../../../system/recipe-parts';

/** Shared visible anatomy for dialog, drawer, and fullscreen compositions. */
export function createOverlayParts<Name extends string>(name: Name) {
  const BodyPart = createPart(name, 'body', 'div');
  function Body(props: SamblElementProps<'div'>) {
    return <BodyPart tabIndex={0} {...props} />;
  }
  return {
    Header: createPart(name, 'header', 'header'),
    Body: Body as typeof BodyPart,
    Footer: createPart(name, 'footer', 'footer'),
  };
}

type OverlayState = {
  open: boolean;
  getContentProps: () => { 'aria-modal'?: boolean | 'true' | 'false' };
};
export function createOverlayTrigger<Element extends ElementType>(
  element: Element,
  useOverlay: () => OverlayState,
) {
  const Base = createSamblElement(element);
  const Render = Base as ElementType;
  function Trigger(props: SamblElementProps<Element>) {
    const overlay = useOverlay();
    const modal = overlay.open && overlay.getContentProps()['aria-modal'];
    // Ark hides the background while the modal owns focus. Restore the caller's tab order on close.
    return <Render {...props} {...(modal === true || modal === 'true' ? { tabIndex: -1 } : {})} />;
  }
  return Trigger as typeof Base;
}
