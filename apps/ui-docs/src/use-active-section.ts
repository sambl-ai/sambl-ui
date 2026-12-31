import { useEffect, useState } from 'react';

// Follow the section at the sticky header without creating history entries while scrolling.
export function useActiveSection(page: string | null | undefined) {
  const [anchor, setAnchor] = useState('');
  useEffect(() => {
    const main = document.getElementById('main-content');
    if (!page || !main) return;
    const bar = document.querySelector('.ui-topbar');
    let pending = 0;
    const sync = () => {
      pending = 0;
      const line = (bar?.getBoundingClientRect().bottom ?? 0) + 32;
      const bottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const sections = [...main.querySelectorAll('section[id]')];
      let visible = sections[0];
      for (const section of sections) {
        const top = section.getBoundingClientRect().top;
        if (top <= line || (bottom && top < window.innerHeight)) visible = section;
        if (
          bottom &&
          window.location.hash === `#${section.id}` &&
          top >= line - 36 &&
          top < window.innerHeight
        ) {
          visible = section;
          break;
        }
      }
      setAnchor(visible ? `#${visible.id}` : '');
    };
    const update = () => {
      if (!pending) pending = requestAnimationFrame(sync);
    };
    const observer = new ResizeObserver(update);
    observer.observe(main);
    if (bar) observer.observe(bar);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('hashchange', update);
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('hashchange', update);
      window.removeEventListener('resize', update);
      cancelAnimationFrame(pending);
    };
  }, [page]);
  return anchor;
}
