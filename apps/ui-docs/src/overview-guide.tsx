import { Box, Typography } from '@sambl/ui';
import { Link as DocLink } from '@tanstack/react-router';
import { SectionHeading } from './section-heading';

export const overviewSections = [
  ['purpose', 'Components and design'],
  ['architecture', 'How it works'],
  ['explore', 'Explore the kit'],
] as const;

export const overviewText = [
  'Sambl UI is a React component library. Accessible interaction and composable parts come from the components, while a project configuration supplies visual tokens and recipes.',
  'A project contract describes the design. The web configuration compiles tokens, recipes, and media conditions. SamblProvider makes the selected configuration available to components.',
  'Install the packages and connect SamblProvider, start an app with @sambl/create-sambl-app, learn core style props, or browse components by category.',
];

const destinations = [
  {
    href: '/get-started/installation',
    label: 'Installation',
    description: 'Install the packages and connect SamblProvider to Vite or Next.js.',
  },
  {
    href: '/get-started/create-sambl-app',
    label: 'Create Sambl App',
    description: 'Start a Next.js or TanStack Start project with the configuration ready.',
  },
  {
    href: '/get-started/core',
    label: 'Core concepts',
    description: 'Use elements, style props, tokens, responsive values, and compound parts.',
  },
  {
    href: '/actions',
    label: 'Browse components',
    description: 'See the available actions and follow a component into its reference.',
  },
];

export function OverviewGuide() {
  return (
    <Box as="article" className="ui-component-detail ui-guide" preset="text.250.default">
      <Box as="header" className="ui-detail-heading ui-guide-hero">
        <Typography preset="compact.250.accent">Sambl UI</Typography>
        <Typography as="h1" preset="display.500.accent">
          What is Sambl UI?
        </Typography>
        <Typography as="p" preset="text.300.default">
          React components with accessible interaction, composable parts and styles driven by your
          project’s design.
        </Typography>
      </Box>
      <Box as="section" id="purpose" className="ui-doc-section">
        <SectionHeading id="purpose" title="Components and design" />
        <p>
          <code>@sambl/ui</code> provides the component structure and behavior. Your project
          configuration provides the appearance through tokens, recipes and responsive conditions.
          You choose the parts and content of each component in React.
        </p>
        <p>
          This reference documents the public React API, shows working examples and explains how
          each component fits into the same system.
        </p>
      </Box>
      <Box as="section" id="architecture" className="ui-doc-section">
        <SectionHeading id="architecture" title="How it works" />
        <ol className="ui-guide-steps">
          <li>
            <strong>Describe the design</strong>
            <span>A contract defines the available tokens, component variants and platforms.</span>
          </li>
          <li>
            <strong>Compile the configuration</strong>
            <span>The integration generates CSS and TypeScript declarations for your project.</span>
          </li>
          <li>
            <strong>Render components</strong>
            <span>
              SamblProvider supplies the chosen configuration. Components use its recipes while
              keeping their React behavior.
            </span>
          </li>
        </ol>
      </Box>
      <Box as="section" id="explore" className="ui-doc-section">
        <SectionHeading id="explore" title="Explore the kit" />
        <nav aria-label="Start using Sambl UI" className="ui-guide-cards">
          {destinations.map(({ href, label, description }) => (
            <DocLink
              activeOptions={{ exact: true, includeHash: false }}
              key={href}
              to={href}
              className="ui-guide-card"
            >
              <strong>{label}</strong>
              <span>{description}</span>
              <span aria-hidden="true" className="ui-guide-card-arrow">
                ↗
              </span>
            </DocLink>
          ))}
        </nav>
      </Box>
    </Box>
  );
}
