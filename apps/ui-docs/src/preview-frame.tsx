import { Box } from '@sambl/ui';
import { useLayoutEffect, useRef } from 'react';
import type { FrameWindow, PreviewData } from './preview-document';
export function PreviewFrame({ size, ...data }: PreviewData & { size?: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const update = () => {
      const win = frame.contentWindow as FrameWindow | null;
      win?.renderSamblPreview?.(data);
    };
    frame.addEventListener('sambl-ready', update);
    update();
    return () => frame.removeEventListener('sambl-ready', update);
  }, [data]);
  useLayoutEffect(() => {
    const container = ref.current?.parentElement;
    if (container) container.scrollLeft = 0;
  }, [size]);
  return (
    <Box
      className="ui-frame-scroll"
      data-menu={data.name === 'select' || data.name === 'dropdown' ? true : undefined}
      role="region"
      aria-label="Preview viewport"
      tabIndex={size ? 0 : undefined}
    >
      <Box
        as="iframe"
        ref={ref}
        title="Live component"
        src="/preview.html"
        width={size ?? '100%'}
      />
    </Box>
  );
}
