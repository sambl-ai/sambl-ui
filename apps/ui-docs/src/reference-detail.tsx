import { runUiCode, type UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { Box, Link, Typography } from '@sambl/ui';
import { Link as DocLink } from '@tanstack/react-router';
import { ApiProvider, ApiText } from './api-links';
import { ApiEvents, ApiTables } from './api-tables';
import { CodeBlock } from './code-block';
import { anatomyNotes, loadingNote, summaryFor } from './component-summary';
import { categoryPath } from './doc-routes';
import type { Destination } from './document-index';
import { eventAccessibilityGuidance } from './event-accessibility-guidance';
import { IconGuide } from './icon-guide';
import { ImageGuide } from './image-guide';
import { LinkGuide } from './link-guide';
import { categoryFor } from './reference-categories';
import { CodeBuilder } from './reference-code-builder';
import { relationLabels, titleCase } from './reference-format';
import type { Source } from './reference-source';
import { SectionHeading } from './section-heading';

function DetailList({
  title,
  items,
  axis = false,
}: {
  title: string;
  items: readonly string[];
  axis?: boolean;
}) {
  if (!items.length) return null;
  return (
    <Box className="ui-data-group">
      <Typography as="h3" preset="text.250.accent">
        {axis ? <ApiText>{title}</ApiText> : title}
      </Typography>
      <ul className="ui-pill-list">
        {items.map((item) => (
          <li key={item}>
            <code>
              {title === 'Public parts' || title === 'Composes & used by' ? (
                <ApiText>{item}</ApiText>
              ) : (
                item
              )}
            </code>
          </li>
        ))}
      </ul>
    </Box>
  );
}

function LoadingGuide({ name }: { name: string }) {
  const button = name === 'button' ? 'Button' : name === 'flex-button' ? 'FlexButton' : null;
  return (
    <>
      <p>
        <ApiText>{loadingNote(name)}</ApiText>
      </p>
      {button && (
        <details className="ui-loading-details">
          <summary>Custom loading indicator</summary>
          <CodeBlock
            defer
            title="Pending action"
            source={`import { ${button} } from '@sambl/ui';

<${button}.Root loading loadingIndicator="Saving…" loadingLabel="Saving changes">
  ${name === 'button' ? '<Button.Label>Save changes</Button.Label>' : '<FlexButton.Content>Save changes</FlexButton.Content>'}
</${button}.Root>`}
          />
        </details>
      )}
    </>
  );
}

function VariantSummary({ component }: { component: UiCodeComponentReference }) {
  const axes = Object.entries(component.dimensionValues);
  const groups = Object.entries(component.stateGroups);
  const themes = component.themes.length > 1 ? component.themes : [];
  const empty = !axes.length && !groups.length && !themes.length && !component.publicProps?.loading;
  return (
    <div className="ui-info-grid">
      {empty && <p>There are no separate variant or state choices for this component.</p>}
      {axes.map(([key, values]) => (
        <DetailList key={key} title={key} items={values} axis />
      ))}
      <DetailList title="Themes" items={themes} />
      {groups.map(([group, values]) => (
        <DetailList key={group} title={titleCase(group)} items={values} />
      ))}
      {component.publicProps?.loading && <LoadingGuide name={component.name} />}
    </div>
  );
}

export function ComponentDetail({
  component,
  source,
  modes,
  onSelect,
}: {
  onSelect: (target: Destination, id: string) => void;
  modes: Record<string, string>;
  component: UiCodeComponentReference;
  source: Source;
}) {
  const guideLink = (label: string, section: string) => (
    <Link asChild>
      <DocLink to="/get-started/core" hash={section}>
        {label}
      </DocLink>
    </Link>
  );
  const api = source.reference.publicApi?.components[component.name];
  const summary = summaryFor(api);
  const anatomy = runUiCode(
    {
      schemaVersion: 1,
      action: 'code',
      component: component.name,
      section: component.section,
      selection: {
        parts:
          component.name === 'input' || component.name === 'field'
            ? ['AddonStart', 'AddonEnd']
            : [],
        inputs:
          component.name === 'button' || component.name === 'flex-button'
            ? { example: 'icons-both' }
            : component.name === 'image'
              ? { src: '/image-example.png', alt: 'Abstract colorful shapes' }
              : {},
      },
    },
    source.reference,
  );
  const defaults = {
    ...source.defaults[
      component.section === 'shared' ? `shared-${component.name}` : component.name
    ],
  };
  if (component.name === 'chips') defaults.intent ??= source.defaults.chip?.intent;
  return (
    <ApiProvider
      key={component.name}
      owner={api?.exportName ?? titleCase(component.name)}
      direct={!api?.parts.length}
      reference={source.reference}
      component={component}
      visit={onSelect}
    >
      <Box as="article" className="ui-component-detail" preset="text.250.default">
        <Box as="header" className="ui-detail-heading">
          <Typography preset="compact.200.default">
            <DocLink to={categoryPath(categoryFor(component).name)}>
              {categoryFor(component).name}
            </DocLink>{' '}
            / @sambl/ui {source.reference.publicApi?.package?.version}
          </Typography>
          <Typography as="h1" preset="display.500.accent">
            {source.reference.publicApi?.components[component.name]?.exportName ??
              titleCase(component.name)}
          </Typography>
          {summary && (
            <Typography as="p" preset="text.250.default">
              <ApiText>{summary}</ApiText>
            </Typography>
          )}
        </Box>
        <CodeBuilder
          modes={modes}
          source={source}
          key={`${component.section}:${component.name}`}
          component={component}
          defaults={defaults}
        />

        {['icon', 'rich-icon'].includes(component.name) && (
          <IconGuide showMasks={component.name === 'rich-icon'} />
        )}
        {component.name === 'image' && (
          <Typography as="p" preset="text.250.default">
            Replace /image-example.png with a URL served by your app, or{' '}
            <Link href="/image-example.png" download="image-example.png">
              download the example image
            </Link>{' '}
            and place it in your public directory.
          </Typography>
        )}
        <section className="ui-doc-section" id="anatomy" aria-labelledby="anatomy-heading">
          <Box>
            <SectionHeading id="anatomy" headingId="anatomy-heading" title="Anatomy" />
          </Box>
          {anatomyNotes[component.name] && (
            <Typography as="p" preset="text.250.default">
              <ApiText>{anatomyNotes[component.name]}</ApiText>
            </Typography>
          )}

          {anatomy.ok &&
            typeof anatomy.data === 'object' &&
            anatomy.data !== null &&
            'code' in anatomy.data &&
            typeof anatomy.data.code === 'string' && (
              <CodeBlock defer title="Composition" source={anatomy.data.code} />
            )}
          {component.name === 'image' && <ImageGuide />}
          {component.name === 'link' && <LinkGuide source={source} />}
          <div className="ui-info-grid">
            <DetailList
              title="Public parts"
              items={
                api?.parts.length
                  ? api.parts.map((part) => `${api.exportName}.${part}`)
                  : [api?.exportName ?? titleCase(component.name)]
              }
            />

            <DetailList
              title="Composes & used by"
              items={relationLabels(component, source.reference.publicApi)}
            />
          </div>
        </section>

        <section className="ui-doc-section" id="api" aria-labelledby="api-heading">
          <Box>
            <SectionHeading id="api" headingId="api-heading" title="API & axes" />
          </Box>
          <div className="ui-info-grid">
            <Typography as="p" preset="text.250.default">
              See {guideLink('Core style props', 'styles')} for sizing and the shared{' '}
              {guideLink('preset', 'styles')} option. Use {guideLink('as and asChild', 'elements')}{' '}
              for composition. Check {guideLink('part boundaries', 'parts')} for portals and
              behavior-only helpers.
            </Typography>
            {api && <ApiTables component={component} defaults={defaults} />}
          </div>
        </section>

        <section className="ui-doc-section" id="styles" aria-labelledby="styles-heading">
          <Box>
            <SectionHeading id="styles" headingId="styles-heading" title="Variants & states" />
          </Box>
          <VariantSummary component={component} />
        </section>

        <section
          className="ui-doc-section"
          id="accessibility"
          aria-labelledby="accessibility-heading"
        >
          <Box>
            <SectionHeading
              id="accessibility"
              headingId="accessibility-heading"
              title="Events & accessibility"
            />
          </Box>
          {api && <ApiEvents />}
          <ul className="ui-guidance-list">
            {eventAccessibilityGuidance(api).map(({ topic, instruction }) => (
              <li key={topic}>
                <strong>{topic}</strong>
                <span>
                  <ApiText>{instruction}</ApiText>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </Box>
    </ApiProvider>
  );
}
