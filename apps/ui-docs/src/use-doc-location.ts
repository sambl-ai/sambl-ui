import { useLocation, useNavigate } from '@tanstack/react-router';
import { revealApiTarget } from './api-links';
import type { Destination, Navigation } from './doc-routes';

export function focusDestination(anchor: string) {
  if (document.activeElement?.matches('[role="combobox"][aria-expanded="true"]')) return;
  if (anchor && revealApiTarget(anchor)) return;
  const target = document.getElementById(anchor || 'main-content');
  if (!target) return;
  const heading = target.querySelector<HTMLElement>('h1,h2') ?? target;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  if (anchor) target.scrollIntoView();
  else window.scrollTo({ top: 0 });
}

export function useDocLocation(navigation: Navigation, path: string) {
  // A pending URL can belong to the next route while its API model is still loading.
  const hash = useLocation({ select: (location) => location.hash });
  const navigate = useNavigate();
  const page = navigation.byPath.get(path);
  const select = (target: Destination, anchor = '') => {
    const next = navigation.byName.get(target.name);
    if (!next) return;
    if (path === next.path && hash === anchor)
      requestAnimationFrame(() => focusDestination(anchor));
    else void navigate({ to: next.path, hash: anchor });
  };
  return { page, select };
}
