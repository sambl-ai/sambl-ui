import { useCallback, useLayoutEffect, useRef } from 'react';

type Editor = HTMLInputElement | HTMLTextAreaElement;

export function inlineMinimumScale(size: string | undefined) {
  if (size === '400') return 1;
  if (size === '500') return 0.7;
  return 0.5;
}

export function inlineScale(textWidth: number, availableWidth: number, minimum: number) {
  if (textWidth <= 0 || availableWidth <= 0) return 1;
  return Math.max(minimum, Math.min(1, availableWidth / textWidth));
}

function availableWidth(root: HTMLElement) {
  const parent = root.parentElement;
  if (!parent) return 0;
  if (parent.clientWidth <= 0) return 0;
  const outer = getComputedStyle(parent);
  const parentWidth =
    parent.clientWidth -
    (Number.parseFloat(outer.paddingLeft) || 0) -
    (Number.parseFloat(outer.paddingRight) || 0);
  const styles = getComputedStyle(root);
  const maxWidth = styles.maxWidth.endsWith('px')
    ? Number.parseFloat(styles.maxWidth)
    : parentWidth;
  const affixes = root.querySelectorAll<HTMLElement>(
    '[data-sambl-inline-prefix], [data-sambl-inline-postfix]',
  );
  const affixWidth = Array.from(affixes).reduce(
    (sum, node) => sum + node.getBoundingClientRect().width,
    0,
  );
  const gap = Number.parseFloat(styles.columnGap) || 0;
  const padding =
    (Number.parseFloat(styles.paddingLeft) || 0) + (Number.parseFloat(styles.paddingRight) || 0);
  return Math.max(0, Math.min(parentWidth, maxWidth) - affixWidth - gap * affixes.length - padding);
}

function textMetrics(editor: Editor, styles: CSSStyleDeclaration) {
  const context = editor.ownerDocument.createElement('canvas').getContext('2d');
  if (!context) return;
  const guide = editor.parentElement?.querySelector<HTMLElement>('[data-sambl-mask-guide]');
  const lines = (guide?.textContent || editor.value || editor.placeholder || ' ').split('\n');
  const spacing = Number.parseFloat(styles.letterSpacing) || 0;
  const fontSize = Number.parseFloat(styles.fontSize) || 16;
  const family = styles.fontFamily || 'sans-serif';
  return (scale: number) => {
    context.font =
      `${styles.fontStyle} ${styles.fontWeight} ${fontSize * scale}px ${family}`.trim();
    return lines.reduce(
      (max, line) => Math.max(max, context.measureText(line || ' ').width + spacing * line.length),
      0,
    );
  };
}

// Glyph hinting and optical sizing can change the width nonlinearly.
function fittingScale(
  measure: (scale: number) => number,
  width: number,
  full: number,
  min: number,
) {
  const estimated = inlineScale(full, width, min);
  if (estimated === 1 || min === 1) return 1;
  if (measure(min) >= width) return min;
  let low = min;
  let high = 1;
  let candidate = estimated;
  for (let index = 0; index < 7; index++) {
    if (measure(candidate) > width) high = candidate;
    else low = candidate;
    candidate = (low + high) / 2;
  }
  return low;
}

function sizeEditor(editor: Editor) {
  const root = editor.closest<HTMLElement>('[data-sambl-inline-field]');
  if (!root) return;
  const width = availableWidth(root);
  if (width <= 0) return;
  const rootStyles = getComputedStyle(root);
  const measure = textMetrics(editor, rootStyles);
  if (!measure) return;
  const textWidth = measure(1);
  if (textWidth <= 0) return;
  const size =
    rootStyles.getPropertyValue('--sambl-inline-size').trim() || root.dataset.samblInlineSize;
  // Let flex layout account for a constrained root and siblings before measuring the fit.
  const target = Math.min(width, Math.ceil(textWidth) + 2);
  editor.style.width = `${target}px`;
  const usable = Math.max(1, Math.min(target, editor.clientWidth || target) - 2);
  const scale = fittingScale(measure, usable, textWidth, inlineMinimumScale(size));
  const line =
    (Number.parseFloat(rootStyles.lineHeight) || Number.parseFloat(rootStyles.fontSize) * 1.2) *
    scale;
  editor.style.setProperty('--sambl-inline-scale', String(scale));
  editor.style.fontSize = 'calc(1em * var(--sambl-inline-scale))';
  if (line) editor.style.lineHeight = `${line}px`;
  if (editor instanceof HTMLTextAreaElement) {
    const rows = Number(editor.getAttribute('rows') ?? 1);
    editor.style.height = '0px';
    editor.style.height = `${Math.max(line * rows, editor.scrollHeight)}px`;
  }
}

/** Measure the editable value without changing its native value, caret, or selection. */
export function useInlineSizing() {
  const editor = useRef<Editor | null>(null);
  const scheduled = useRef(false);
  const measure = useCallback(() => {
    if (scheduled.current) return;
    scheduled.current = true;
    queueMicrotask(() => {
      scheduled.current = false;
      if (editor.current) sizeEditor(editor.current);
    });
  }, []);
  useLayoutEffect(() => {
    if (editor.current) sizeEditor(editor.current);
  });
  const attach = useCallback(
    (node: Editor) => {
      editor.current = node;
      const root = node.closest<HTMLElement>('[data-sambl-inline-field]');
      if (!root) return;
      let frame = 0;
      const observer =
        typeof ResizeObserver === 'undefined'
          ? null
          : new ResizeObserver(() => {
              cancelAnimationFrame(frame);
              frame = requestAnimationFrame(measure);
            });
      if (root.parentElement) observer?.observe(root.parentElement);
      observer?.observe(root);
      const form = node.form;
      const reset = measure;
      const viewport = node.ownerDocument.defaultView;
      viewport?.addEventListener('resize', measure);
      form?.addEventListener('reset', reset);
      return () => {
        editor.current = null;
        viewport?.removeEventListener('resize', measure);
        observer?.disconnect();
        cancelAnimationFrame(frame);
        form?.removeEventListener('reset', reset);
      };
    },
    [measure],
  );
  return { attach, measure };
}
