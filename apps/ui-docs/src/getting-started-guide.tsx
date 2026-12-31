import { Box, Typography } from '@sambl/ui';
import { Link as DocLink } from '@tanstack/react-router';
import { CodeBlock } from './code-block';
import { SectionHeading } from './section-heading';

export const gettingStartedSections = [
  ['create', 'Create an app'],
  ['layout', 'Choose the repository layout'],
  ['package-manager', 'Package managers'],
  ['workflow', 'Plan and test the app'],
  ['next', 'Next steps'],
] as const;

export const gettingStartedText = [
  'Create Sambl App with the @sambl/create-app package and pnpm create @sambl/app my-app. Choose Next.js or TanStack Start with --template. The default is TanStack Start.',
  'Choose --layout single or --layout monorepo. The monorepo uses Turborepo, keeps the web app in apps/web and runs dev, build and typecheck from the root.',
  'The generated project uses pnpm by default. Set --package-manager npm, yarn or bun. Add --no-install to create files without installing dependencies.',
  'Use the project-intake skill and docs/brief.md. Run Vitest, Playwright, axe and Biome, and optionally install Git hooks.',
  'Explore the generated project, use sambl-ui-gen for component code, and connect a project design through sambl-ui-config.',
];

export function GettingStartedGuide() {
  return (
    <Box as="article" className="ui-component-detail" preset="text.250.default">
      <Box as="header" className="ui-detail-heading">
        <Typography preset="compact.250.accent">Sambl UI</Typography>
        <Typography as="h1" preset="display.500.accent">
          Create Sambl App
        </Typography>
        <Typography as="p" preset="text.300.default">
          Generate a Next.js or TanStack Start app with the provider, configuration and type
          generation already connected.
        </Typography>
      </Box>
      <Box as="section" id="create" className="ui-doc-section">
        <SectionHeading id="create" title="Create an app" />
        <p>
          Use the <code>@sambl/create-app</code> package with Node.js 26 LTS for a new project. The
          default template is TanStack Start. Pass <code>--template next</code> for Next.js App
          Router. Both templates include the Sambl provider, example components and automatic
          generation of the active design configuration.
        </p>
        <p>
          Put reusable components in <code>src/components</code> and keep route files in{' '}
          <code>src/app</code> for Next.js or <code>src/routes</code> for TanStack Start. Both
          starters include Axios, Zod, TanStack Query, Form, Pacer, Table and Virtual. Import the
          tools your application uses.
        </p>
        <CodeBlock title="Create a TanStack app" source="pnpm create @sambl/app my-app" />
        <CodeBlock
          title="Create a Next.js app"
          source="pnpm create @sambl/app my-app --template next"
        />
      </Box>
      <Box as="section" id="layout" className="ui-doc-section">
        <SectionHeading id="layout" title="Choose the repository layout" />
        <p>
          <code>single</code> puts the application in the project root and is the default. Choose{' '}
          <code>monorepo</code> for a Turborepo workspace with the application in{' '}
          <code>apps/web</code>. In both layouts, run the project commands from the new project
          root.
        </p>
        <CodeBlock
          title="Create a Next.js monorepo"
          source="pnpm create @sambl/app my-app --template next --layout monorepo"
        />
        <CodeBlock
          title="Start either project"
          source={`cd my-app
pnpm dev`}
        />
      </Box>
      <Box as="section" id="package-manager" className="ui-doc-section">
        <SectionHeading id="package-manager" title="Package managers" />
        <p>
          The CLI defaults to pnpm. Selecting another tab adds <code>--package-manager</code> so the
          generated project uses the same tool. Pass <code>--no-install</code> to write the files
          and install dependencies later.
        </p>
        <CodeBlock
          title="Set the package manager explicitly"
          source="pnpm create @sambl/app my-app --template next --package-manager pnpm"
        />
        <CodeBlock
          title="Generate files without installing"
          source="pnpm create @sambl/app my-app --template tanstack --no-install"
        />
      </Box>
      <Box as="section" id="workflow" className="ui-doc-section">
        <SectionHeading id="workflow" title="Plan and test the app" />
        <p>
          Start with <code>docs/brief.md</code> in the application directory. In a monorepo this is{' '}
          <code>apps/web/docs/brief.md</code>. The <code>project-intake</code> skill helps record
          product decisions in <code>docs/product.md</code> and define the first feature. The
          starter works with the default design before you connect a project contract.
        </p>
        <p>
          Run the following checks from the repository root. Vitest checks that lines, statements,
          branches and functions each reach at least 85% coverage. The separate unused check reports
          TypeScript declarations and parameters with no references.
        </p>
        <CodeBlock
          title="Check the project"
          source={`pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage
pnpm unused
pnpm build`}
        />
        <p>
          Install Chromium once in the application directory. Playwright builds and starts the app
          for the browser tests, which include axe accessibility checks.
        </p>
        <CodeBlock
          title="Run browser tests"
          source={`pnpm playwright install chromium
pnpm test:e2e`}
        />
        <p>
          After initializing Git, enable the optional hooks from the repository root to run Biome on
          staged files and check commit messages against <code>COMMIT_CONVENTION.md</code>.
        </p>
        <CodeBlock title="Enable Git hooks" source="pnpm hooks:install" />
        <p>
          To run the app in Docker, use the Dockerfile at the repository root after installing
          dependencies and creating the lockfile. The build uses Node.js 26 and copies the Next.js
          standalone server or the TanStack Start server built by Nitro into a non-root Alpine
          container.
        </p>
      </Box>
      <Box as="section" id="next" className="ui-doc-section">
        <SectionHeading id="next" title="Next steps" />
        <p>
          Open the generated page and edit its components. In a monorepo, change to{' '}
          <code>apps/web</code> before running the CLI. Use the installed CLI to find a component or
          get a JSX example. The framework integration updates the project configuration during
          development and before builds.
        </p>
        <CodeBlock
          title="Inspect a component"
          source={`pnpm sambl-ui-gen list --query button
pnpm sambl-ui-gen code button`}
        />
        <p>
          Read{' '}
          <DocLink to="/get-started/installation" hash="design">
            Installation
          </DocLink>{' '}
          to connect a project design or inspect{' '}
          <DocLink to="/get-started/core">Core concepts</DocLink> before browsing the
          <DocLink to="/actions"> component catalog</DocLink>.
        </p>
      </Box>
    </Box>
  );
}
