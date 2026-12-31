import { Box, Button, Flex, Icon, SamblProvider, Typography } from '@sambl/ui';
import { Link as DocLink, useHydrated } from '@tanstack/react-router';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { CategoryPage } from './category-page';
import { CoreGuide } from './core-guide';
import { componentPath, createNavigation, guides } from './doc-routes';
import { DocumentSearch } from './document-search';
import { GettingStartedGuide } from './getting-started-guide';
import { InstallationGuide } from './installation-guide';
import { OverviewGuide } from './overview-guide';
import { useReferenceAppearance } from './reference-appearance';
import { ComponentDetail } from './reference-detail';
import { PageNavigation, ReferenceNavigation } from './reference-navigation';
import { ReferenceOutline } from './reference-outline';
import type { Source } from './reference-source';
import { useActiveSection } from './use-active-section';
import { useDocLocation } from './use-doc-location';

function ThemeButton({ theme, toggle }: { theme: string; toggle: () => void }) {
  const hydrated = useHydrated();
  return (
    <Button.Root
      disabled={!hydrated}
      size="400"
      variant="secondary"
      intent="neutral"
      aria-label="Dark theme"
      aria-pressed={theme === 'dark'}
      onClick={toggle}
    >
      <Button.Icon>
        <Icon size={16} viewBox="0 0 24 24">
          <path
            d="M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z"
            fill="none"
            strokeWidth="2"
            stroke="currentColor"
          />
        </Icon>
      </Button.Icon>
      <Button.Label>{theme === 'light' ? 'Dark' : 'Light'}</Button.Label>
    </Button.Root>
  );
}

function GetStarted() {
  return (
    <article className="ui-component-detail ui-guide">
      <header className="ui-detail-heading">
        <Typography as="h1" preset="display.500.accent">
          Get Started
        </Typography>
        <p>Set up Sambl in an existing React project or create a new app.</p>
      </header>
      <nav aria-label="Get Started guides" className="ui-guide-cards">
        {guides.map((guide) => (
          <DocLink key={guide.path} to={guide.path} className="ui-guide-card">
            <strong>{guide.label}</strong>
            <span>{guide.description}</span>
            <span className="ui-guide-card-arrow" aria-hidden="true">
              ↗
            </span>
          </DocLink>
        ))}
      </nav>
    </article>
  );
}

function PageContent({
  source,
  modes,
  page,
  select,
}: { source: Source; modes: Record<string, string> } & Pick<
  ReturnType<typeof useDocLocation>,
  'page' | 'select'
>) {
  if (page?.group) return <CategoryPage group={page.group} hrefFor={componentPath} />;
  if (page?.component)
    return (
      <ComponentDetail onSelect={select} component={page.component} modes={modes} source={source} />
    );
  switch (page?.target.name) {
    case 'get-started':
      return <GetStarted />;
    case 'overview':
      return <OverviewGuide />;
    case 'installation':
      return <InstallationGuide />;
    case 'create-sambl-app':
      return <GettingStartedGuide />;
    case 'core':
      return <CoreGuide source={source} modes={modes} />;
    default:
      return (
        <article className="ui-component-detail">
          <h1>Page not found</h1>
          <DocLink to="/">Return to Sambl UI</DocLink>
        </article>
      );
  }
}
export function ReferenceApp({
  source,
  path,
  serverStylePlacement,
}: {
  source: Source;
  path: string;
  serverStylePlacement: 'inline' | 'external';
}) {
  const navigation = useMemo(() => createNavigation(source.reference), [source.reference]);
  const { page, select } = useDocLocation(navigation, path);
  const { theme, modes, toggleTheme } = useReferenceAppearance();
  const header = useRef<HTMLElement>(null);
  const anchor = useActiveSection(path);
  const outline = page && !page.group && page.target.name !== 'get-started';
  useLayoutEffect(() => {
    document.querySelectorAll('style[data-sambl-ssr-static]').forEach((style) => {
      style.remove();
    });
  }, []);
  useLayoutEffect(() => {
    const bar = header.current;
    if (!bar) return;
    const update = () => {
      document.documentElement.style.setProperty('--doc-top', `${bar.offsetHeight}px`);
      const active = document.activeElement;
      if (
        active?.id &&
        active.id === window.location.hash.slice(1) &&
        active.getBoundingClientRect().top < bar.getBoundingClientRect().bottom
      )
        active.scrollIntoView();
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  return (
    <SamblProvider config={source.config} serverStylePlacement={serverStylePlacement}>
      <Box
        className="ui-docs-shell"
        preset="semantic.paragraph-m.default"
        data-theme={theme}
        data-platform="web"
      >
        <a className="ui-skip-link" href="#main-content">
          Skip to content
        </a>
        <Flex
          ref={header}
          as="header"
          aria-label="UI Docs"
          alignItems="center"
          justifyContent="space-between"
          flexWrap="wrap"
          gap="12px"
          className="ui-topbar"
        >
          <DocLink to="/" aria-label="Sambl UI Docs home" className="ui-brand">
            <img src="/favicon.svg" width="30" height="30" alt="" />
            <img src="/logo.svg" width="92" height="30" alt="" />
            <Typography preset="compact.300.accent">UI Docs</Typography>
          </DocLink>

          <DocumentSearch
            components={navigation.owners}
            api={source.reference.publicApi}
            onSelect={select}
          />
          <ThemeButton theme={theme} toggle={toggleTheme} />
        </Flex>
        <div className="ui-main-grid">
          <ReferenceNavigation navigation={navigation} path={path} />
          <main
            id="main-content"
            aria-label="Component documentation"
            className="ui-main-content"
            data-wide={!outline}
          >
            <PageContent key={path} page={page} select={select} source={source} modes={modes} />
            <PageNavigation navigation={navigation} path={path} />
          </main>
          {outline && <ReferenceOutline name={page.target.name} anchor={anchor} />}
        </div>
      </Box>
    </SamblProvider>
  );
}
