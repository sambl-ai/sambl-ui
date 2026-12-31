import { Box, Typography } from '@sambl/ui';
import { Link as DocLink } from '@tanstack/react-router';
import { CodeBlock } from './code-block';
import { SectionHeading } from './section-heading';

export const installationSections = [
  ['packages', 'Install the packages'],
  ['vite', 'Vite'],
  ['next', 'Next.js'],
  ['design', 'Use your own design'],
  ['typegen', 'Type generation'],
] as const;

export const installationText = [
  'Install @sambl/ui and @sambl/ui-config in your React application. Add @sambl/icons when you need the default icons. The generator is available from @sambl/token-contract.',
  'Add samblUi() from @sambl/ui-config/vite to Vite plugins. Wrap the React tree with SamblProvider and pass the web configuration.',
  'Use withSamblUi() from @sambl/ui-config/next in the Next.js App Router. Add a client Providers component with SamblProvider and the generated sambl-config module.',
  'Run sambl-ui-config init with a project contract JSON. Vite and Next.js pick up project source and generate configuration for the active web platform.',
  'The Vite and Next.js integrations generate the complete project declarations during development and before builds. Run sambl-ui-config typegen when TypeScript checks run first.',
];

const viteConfig = `import { defineConfig } from 'vite';
import { samblUi } from '@sambl/ui-config/vite';

export default defineConfig({ plugins: [samblUi()] });`;

const viteProvider = `import { SamblProvider } from '@sambl/ui';
import config from '@sambl/ui-config/web';
import type { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return <SamblProvider config={config}>{children}</SamblProvider>;
}`;

const nextConfig = `import { withSamblUi } from '@sambl/ui-config/next';

export default withSamblUi();`;

const nextProvider = `'use client';

import type { ReactNode } from 'react';
import { SamblProvider } from '@sambl/ui';
import config from './sambl-config';

export function Providers({ children }: { children: ReactNode }) {
  return <SamblProvider config={config}>{children}</SamblProvider>;
}`;

export function InstallationGuide() {
  return (
    <Box as="article" className="ui-component-detail ui-guide" preset="text.250.default">
      <Box as="header" className="ui-detail-heading ui-guide-hero">
        <Typography preset="compact.250.accent">Get Started</Typography>
        <Typography as="h1" preset="display.500.accent">
          Installation
        </Typography>
        <Typography as="p" preset="text.300.default">
          Connect your React app to the web design, then render components under one SamblProvider.
        </Typography>
      </Box>
      <Box as="section" id="packages" className="ui-doc-section">
        <SectionHeading id="packages" title="Install the packages" />
        <p>
          Add the component library and configuration integration to an existing React project. The
          default icon pack and contract CLI are optional additions.
        </p>
        <CodeBlock title="Install Sambl UI" source="pnpm add @sambl/ui @sambl/ui-config" />
        <CodeBlock
          title="Optional icons and contract CLI"
          source="pnpm add @sambl/icons @sambl/token-contract"
        />
      </Box>
      <Box as="section" id="vite" className="ui-doc-section">
        <SectionHeading id="vite" title="Vite" />
        <p>
          Add <code>samblUi()</code> to your existing Vite plugin list. It discovers components in
          your app and prepares their styles during development and before a build.
        </p>
        <CodeBlock title="vite.config.ts" source={viteConfig} />
        <p>
          Place one <code>SamblProvider</code> around the app. The web configuration is a starting
          point for a project without its own contract. Keep the provider at the React root so every
          component receives the same design.
        </p>
        <CodeBlock title="src/providers.tsx" source={viteProvider} />
      </Box>
      <Box as="section" id="next" className="ui-doc-section">
        <SectionHeading id="next" title="Next.js" />
        <p>
          In an App Router project, wrap the Next.js configuration with <code>withSamblUi()</code>.
          The generated configuration is imported by a client provider and passed to children of the
          root layout.
        </p>
        <CodeBlock title="next.config.mjs" source={nextConfig} />
        <CodeBlock title="app/providers.tsx" source={nextProvider} />
        <p>
          Import <code>Providers</code> in <code>app/layout.tsx</code> and wrap its children once.
          Projects using <code>src/app</code> may need <code>../sambl-config</code> as the import
          path from <code>src/app/providers.tsx</code>.
        </p>
      </Box>
      <Box as="section" id="design" className="ui-doc-section">
        <SectionHeading id="design" title="Use your own design" />
        <p>
          Initialize from a full project contract JSON. The integration finds the project files and
          compiles the web platform’s tokens, recipes and conditions. Keep the plugin or Next.js
          wrapper and provider in place.
        </p>
        <CodeBlock
          title="Initialize a project design"
          source="pnpm sambl-ui-config init ./project.contract.json"
        />
        <p>
          To create a contract before editing it, use the contract CLI. A custom design can define
          its own modes and theme selectors.
        </p>
        <CodeBlock
          title="Create a starter contract"
          source="pnpm sambl-ui-gen project create --out sambl.contract.json"
        />
      </Box>
      <Box as="section" id="typegen" className="ui-doc-section">
        <SectionHeading id="typegen" title="Type generation" />
        <p>
          Vite and Next.js generate complete project types when they start and before they build. If
          CI runs TypeScript before the framework, generate the declarations first. Component code
          can then use the variants and token keys from your project.
        </p>
        <CodeBlock
          title="Type check before the framework build"
          source="pnpm sambl-ui-config typegen && pnpm tsc --noEmit"
        />
        <p>
          For an app with the setup included, see{' '}
          <DocLink to="/get-started/create-sambl-app">Create Sambl App</DocLink>. For component
          composition and style props, continue to{' '}
          <DocLink to="/get-started/core">Core concepts</DocLink>.
        </p>
      </Box>
    </Box>
  );
}
