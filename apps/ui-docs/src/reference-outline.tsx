import { Typography } from '@sambl/ui';
import { coreSections } from './core-guide';
import { pageLinks } from './document-index';
import { gettingStartedSections } from './getting-started-guide';
import { installationSections } from './installation-guide';
import { overviewSections } from './overview-guide';

function sectionsFor(name: string) {
  if (name === 'overview') return overviewSections;
  if (name === 'installation') return installationSections;
  if (name === 'create-sambl-app') return gettingStartedSections;
  if (name === 'core') return coreSections;
  return pageLinks;
}

export function ReferenceOutline({ name, anchor }: { name: string; anchor: string }) {
  const sections = sectionsFor(name);
  const current = anchor || `#${sections[0][0]}`;
  return (
    <aside className="ui-on-this-page" aria-label="On this page">
      <Typography preset="compact.250.accent">On this page</Typography>
      <nav aria-label="Page sections">
        {['icon', 'rich-icon'].includes(name) && (
          <a href="#icons" aria-current={anchor === '#icons' ? 'location' : undefined}>
            Icons Generator
          </a>
        )}
        {sections.map(([id, title]) => (
          <a key={id} href={`#${id}`} aria-current={current === `#${id}` ? 'location' : undefined}>
            {title}
          </a>
        ))}
      </nav>
    </aside>
  );
}
