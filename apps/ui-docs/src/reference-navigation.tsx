import { Button, Typography } from '@sambl/ui';
import { Link as DocLink, useHydrated } from '@tanstack/react-router';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Navigation } from './doc-routes';
export function ReferenceNavigation({
  navigation,
  path,
}: {
  navigation: Navigation;
  path: string;
}) {
  const hydrated = useHydrated();
  const nav = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    if (!path || !window.matchMedia('(min-width: 761px)').matches) return;
    const link = nav.current?.querySelector('[aria-current="page"]');
    if (!(link instanceof HTMLElement) || !nav.current) return;
    const box = nav.current.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom)
      nav.current.scrollTop += item.top - box.top - 160;
  }, [path]);
  return (
    <nav ref={nav} className="ui-navigation" aria-label="Component reference">
      <Button.Root
        className="ui-nav-toggle"
        disabled={!hydrated}
        variant="secondary"
        intent="brand"
        size="400"
        aria-expanded={expanded}
        aria-controls="ui-nav-links"
        onClick={() => setExpanded(!expanded)}
      >
        Browse components
      </Button.Root>
      <div id="ui-nav-links" data-expanded={expanded}>
        {navigation.sections.map(({ page, children }) => (
          <section key={page.path} aria-label={page.label} className="ui-nav-group">
            <Typography as="h2" preset="compact.200.accent">
              <DocLink
                activeOptions={{ exact: true, includeHash: false }}
                to={page.path}
                aria-current={path === page.path ? 'page' : undefined}
                onClick={() => setExpanded(false)}
              >
                {page.label}
              </DocLink>
            </Typography>
            <ul>
              {children.map((child) => (
                <li key={child.path}>
                  <DocLink
                    activeOptions={{ exact: true, includeHash: false }}
                    to={child.path}
                    aria-current={path === child.path ? 'page' : undefined}
                    onClick={() => setExpanded(false)}
                  >
                    {child.label}
                  </DocLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
export function PageNavigation({ navigation, path }: { navigation: Navigation; path: string }) {
  const index = navigation.pages.findIndex((page) => page.path === path);
  if (index < 0) return null;
  return (
    <nav className="ui-pager" aria-label="Page navigation">
      {([-1, 1] as const).map((direction) => {
        const page = navigation.pages[index + direction];
        if (!page) return null;
        const previous = direction < 0;
        return (
          <DocLink
            activeOptions={{ exact: true, includeHash: false }}
            to={page.path}
            key={page.path}
            rel={previous ? 'prev' : 'next'}
          >
            <span>{previous ? '← Previous' : 'Next →'}</span>
            <strong>{page.label}</strong>
          </DocLink>
        );
      })}
    </nav>
  );
}
