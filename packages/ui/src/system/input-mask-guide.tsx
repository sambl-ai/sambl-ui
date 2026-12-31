import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

// A centered or end-aligned value must share its line with the unfilled suffix.
// Reserve only the visible part of the suffix and leave native bidi/caret behavior intact.
function reserveHintSpace(node: HTMLElement, overlay: HTMLElement, styles: CSSStyleDeclaration) {
  const { textAlign, direction } = styles;
  const atEnd = textAlign === 'end' || textAlign === (direction === 'rtl' ? 'left' : 'right');
  if (!atEnd && textAlign !== 'center') return;
  const hint = overlay.querySelector<HTMLElement>('[data-sambl-mask-hint]');
  const prefix = hint?.previousElementSibling;
  if (!hint || !prefix) return;
  const available = Math.max(0, overlay.clientWidth - prefix.getBoundingClientRect().width - 1);
  const reserved = Math.min(available, hint.getBoundingClientRect().width);
  if (!reserved) return;
  const previous = node.style.paddingInlineEnd;
  const inset = Number.parseFloat(styles.paddingInlineEnd) || 0;
  const applied = `${reserved + inset}px`;
  node.style.paddingInlineEnd = applied;
  const saved = node.style.paddingInlineEnd;
  return () => {
    if (node.style.paddingInlineEnd === saved) node.style.paddingInlineEnd = previous;
  };
}

export function MaskGuide({
  editor,
  prefix,
  suffix,
}: {
  editor: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  prefix: string;
  suffix: string;
}) {
  const guide = useRef<HTMLSpanElement>(null);
  const restore = useRef<(() => void) | undefined>(undefined);
  const sync = useCallback(() => {
    restore.current?.();
    restore.current = undefined;
    const node = editor.current;
    const overlay = guide.current;
    const anchor = overlay?.offsetParent;
    if (!node || !overlay || !(anchor instanceof HTMLElement)) return;
    const styles = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const numeric = (value: string) => Number.parseFloat(value) || 0;
    const leftInset = numeric(styles.borderLeftWidth) + numeric(styles.paddingLeft);
    const topInset = numeric(styles.borderTopWidth) + numeric(styles.paddingTop);
    const rightInset = numeric(styles.paddingRight);
    const bottomInset = numeric(styles.paddingBottom);
    overlay.style.left = `${rect.left - anchorRect.left - anchor.clientLeft + anchor.scrollLeft + leftInset}px`;
    overlay.style.top = `${rect.top - anchorRect.top - anchor.clientTop + anchor.scrollTop + topInset}px`;
    overlay.style.width = `${Math.max(0, node.clientWidth - numeric(styles.paddingLeft) - rightInset)}px`;
    overlay.style.height = `${Math.max(0, node.clientHeight - numeric(styles.paddingTop) - bottomInset)}px`;
    overlay.style.fontFamily = styles.fontFamily;
    overlay.style.fontSize = styles.fontSize;
    overlay.style.fontWeight = styles.fontWeight;
    overlay.style.fontStyle = styles.fontStyle;
    overlay.style.lineHeight = styles.lineHeight;
    overlay.style.fontVariant = styles.fontVariant;
    overlay.style.fontStretch = styles.fontStretch;
    overlay.style.fontKerning = styles.fontKerning;
    overlay.style.fontFeatureSettings = styles.fontFeatureSettings;
    overlay.style.letterSpacing = styles.letterSpacing;
    overlay.style.wordSpacing = styles.wordSpacing;
    overlay.style.textTransform = styles.textTransform;
    overlay.style.textIndent = styles.textIndent;
    overlay.style.textAlign = styles.textAlign;
    overlay.style.direction = styles.direction;
    overlay.style.overflowWrap = styles.overflowWrap;
    overlay.style.tabSize = styles.tabSize;
    const content = overlay.firstElementChild;
    if (content instanceof HTMLElement) {
      content.style.whiteSpace = node instanceof HTMLTextAreaElement ? 'pre-wrap' : 'pre';
      restore.current = reserveHintSpace(node, overlay, styles);
      // Server markup has no editor metrics. Reveal the guide only once it is aligned.
      overlay.style.visibility = 'visible';
      content.style.transform = `translate(${-node.scrollLeft}px, ${-node.scrollTop}px)`;
    }
  }, [editor]);
  useLayoutEffect(() => {
    sync();
    return () => {
      restore.current?.();
      restore.current = undefined;
    };
  });
  useEffect(() => {
    const node = editor.current;
    if (!node) return;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sync);
    observer?.observe(node);
    const viewport = node.ownerDocument.defaultView;
    node.addEventListener('scroll', sync);
    viewport?.addEventListener('resize', sync);
    return () => {
      observer?.disconnect();
      node.removeEventListener('scroll', sync);
      viewport?.removeEventListener('resize', sync);
    };
  }, [editor, sync]);
  return (
    <span ref={guide} aria-hidden="true" data-sambl-mask-guide="" style={{ visibility: 'hidden' }}>
      <span style={{ display: 'block', whiteSpace: 'pre' }}>
        <span style={{ visibility: 'hidden', unicodeBidi: 'isolate' }}>{prefix}</span>
        <span data-sambl-mask-hint="" style={{ unicodeBidi: 'isolate' }}>
          {suffix}
        </span>
      </span>
    </span>
  );
}
