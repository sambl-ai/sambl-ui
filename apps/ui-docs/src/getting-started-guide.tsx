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
  'Run pnpm dlx @sambl/create-app@latest my-app to choose the repository layout and framework. Use --silent to skip prompts or --help for all options. The defaults are single and TanStack Start.',
  'Choose --layout single or --layout monorepo. The monorepo uses Turborepo, keeps the web app in apps/web and runs dev, build and typecheck from the root.',
  'The generated project uses pnpm by default. Set --package-manager npm, yarn or bun. Add --no-install to create files without installing dependencies.',
  'Use the project-intake skill and docs/brief.md. Run Vitest, Playwright, axe and Biome, and optionally install Git hooks.',
  'Use Sambl MCP tools prepare_ui_project, search_ui_code, get_ui_code_context and generate_ui_code with sambl-ui-gen to build a masked ticket input.',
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
          Run the installer in a terminal. Choose a repository layout first, then a framework. Use
          the arrow keys to change a selection and Enter to confirm it. Press Enter twice for a
          single TanStack Start app. Press Esc or Ctrl+C to cancel before writing files.
        </p>
        <CodeBlock title="Start the wizard" source="pnpm dlx @sambl/create-app@latest my-app" />
        <p>
          The installer asks only about missing choices. Pass <code>--template next</code>
          to choose Next.js and keep the layout question. With <code>--silent</code>, in CI or
          without an interactive terminal, missing choices use their defaults. Installation still
          runs unless you pass <code>--no-install</code>.
        </p>
        <CodeBlock title="Show all options" source="pnpm dlx @sambl/create-app@latest --help" />
        <p>
          Put reusable components in <code>src/components</code> and keep route files in{' '}
          <code>src/app</code> for Next.js or <code>src/routes</code> for TanStack Start. Both
          starters include Axios, Zod, TanStack Query, Form, Pacer, Table and Virtual. Import the
          tools your application uses.
        </p>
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
          source="pnpm dlx @sambl/create-app@latest my-app --silent --no-install"
        />
      </Box>
      <Box as="section" id="workflow" className="ui-doc-section">
        <SectionHeading id="workflow" title="Plan and test the app" />
        <p>
          Start with <code>docs/brief.md</code> in the application directory. In a monorepo this is{' '}
          <code>apps/web/docs/brief.md</code>. The <code>project-intake</code> skill helps record
          product decisions in <code>docs/product.md</code>. Give the agent one outcome and a way to
          check it. For example, a festival attendant enters <code>AB-2048</code> and confirms
          entry. A second lookup must show that the ticket was already used. Start with a demo
          booking in memory and record what should happen for unknown and incomplete codes.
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
          From the application directory (<code>apps/web</code> in a monorepo), ask the agent to
          check the installed API. If Sambl MCP is connected, <code>search_ui_code</code> finds the
          owner of <code>Input.ClearTrigger</code>. Then <code>get_ui_code_context</code>
          lists the public parts and props for <code>input</code>, and <code>generate_ui_code</code>{' '}
          returns a masked example. The CLI also works on its own.
        </p>
        <CodeBlock
          title="Inspect and generate the ticket field"
          source={`pnpm sambl-ui-gen list --query Input.ClearTrigger --json
pnpm sambl-ui-gen show input --json
pnpm sambl-ui-gen code input --input example=masked --prop showMask=true --json`}
        />
        <p>
          The agent connects <code>Input.Root</code> to the ticket lookup with <code>value</code>
          and <code>onValueChange</code>, adds a visible label and tests repeated admission. The
          starter already provides a design. For a new, project-owned contract,{' '}
          <code>prepare_ui_project</code> with <code>action: create</code> returns a revision and a
          CLI command. Review the output path before running it. MCP does not write local files.
        </p>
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
