'use client';

import { ArrowRightIcon, CheckIcon, CopyIcon, SparkleIcon } from '@sambl/icons/mono';
import { Box, Button, Flex, Link } from '@sambl/ui';
import { useState } from 'react';
import { copyToClipboard } from '../../lib';
import { binaryCommand, scriptCommand } from '../../utils';
import type { StarterHomeProps } from './starter-home.types';

const projectFiles = {
  'Next.js': {
    route: 'src/app/page.tsx',
    config: 'next.config.mjs',
    provider: 'src/providers.tsx',
  },
  'TanStack Start': {
    route: 'src/routes/index.tsx',
    config: 'vite.config.ts',
    provider: 'src/routes/__root.tsx',
  },
} as const;

export function StarterHome({ framework, packageManager, layout }: StarterHomeProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const appPrefix = layout === 'monorepo' ? 'apps/web/' : '';
  const cliPrefix = layout === 'monorepo' ? 'cd apps/web && ' : '';
  const paths = projectFiles[framework];
  const files = {
    route: `${appPrefix}${paths.route}`,
    config: `${appPrefix}${paths.config}`,
    provider: `${appPrefix}${paths.provider}`,
  };
  const inspectCommand = `${cliPrefix}${binaryCommand(packageManager, 'sambl-ui-gen code button')}`;
  const designCommand = `${cliPrefix}${binaryCommand(packageManager, 'sambl-ui-config init ./project-contract.json')}`;
  const typecheckCommand = scriptCommand(packageManager, 'typecheck');
  const buildCommand = scriptCommand(packageManager, 'build');

  async function copyCommand(command: string) {
    const success = await copyToClipboard(command);
    setCopied(success ? command : null);
    setCopyFailed(!success);
  }

  return (
    <Box as="main" className="starter-page">
      <Box as="header" className="starter-header">
        <Link href="#home" className="starter-brand" title="Back to top">
          <span className="starter-logo" aria-hidden="true" />
          <span>Sambl UI</span>
          <span className="starter-brand-divider" aria-hidden="true" />
          <span className="starter-brand-small">Starter</span>
        </Link>
        <nav aria-label="Page navigation" className="starter-navigation">
          <Link href="#workspace">Workspace</Link>
          <Link href="#next-steps">Next steps</Link>
        </nav>
      </Box>

      <Box as="section" className="starter-hero" id="home" aria-labelledby="starter-title">
        <Box className="starter-hero-copy">
          <Box className="starter-eyebrow">
            <span className="starter-pulse" aria-hidden="true" />
            Your {framework} project is ready
          </Box>
          <Box as="h1" id="starter-title" className="starter-title">
            Start building with <span>Sambl UI.</span>
          </Box>
          <Box as="p" className="starter-lead">
            Open <code>{files.route}</code> to change this page. Sambl components, project tokens,
            and your design are ready to use.
          </Box>
          <Flex className="starter-actions">
            <Button.Root size="500" onClick={() => void copyCommand(inspectCommand)}>
              <Button.Icon>
                {copied === inspectCommand ? (
                  <CheckIcon aria-hidden="true" />
                ) : (
                  <CopyIcon aria-hidden="true" />
                )}
              </Button.Icon>
              <Button.Label>
                {copied === inspectCommand ? 'Command copied' : 'Copy first command'}
              </Button.Label>
            </Button.Root>
            <Link href="#workspace" className="starter-text-link">
              Explore the starter <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Flex>
          <Box as="p" className="starter-copy-feedback" role="status" aria-live="polite">
            {copyFailed
              ? 'Clipboard unavailable. Select the command below to copy it.'
              : copied
                ? 'Command copied to the clipboard.'
                : ''}
          </Box>
        </Box>

        <Box className="starter-preview" aria-label="Project setup">
          <Box className="starter-preview-top">
            <span className="starter-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>YOUR WORKSPACE</span>
            <span className="starter-preview-live">
              <span aria-hidden="true" /> READY
            </span>
          </Box>
          <Box className="starter-preview-body">
            <Box className="starter-preview-mark">
              <span className="starter-logo starter-logo-large" aria-hidden="true" />
              <span>sambl-ui</span>
              <SparkleIcon aria-hidden="true" />
            </Box>
            <Box as="h2" className="starter-preview-title">
              Everything is connected.
            </Box>
            <Box className="starter-preview-flow" aria-label="Project features">
              <span>React</span>
              <ArrowRightIcon aria-hidden="true" />
              <span>SamblProvider</span>
              <ArrowRightIcon aria-hidden="true" />
              <span>UI</span>
            </Box>
            <Box className="starter-preview-command">
              <span aria-hidden="true">$</span> {inspectCommand}
            </Box>
          </Box>
          <Box className="starter-preview-bottom">
            <span className="starter-preview-swatch" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            Web design · Ready to customize
          </Box>
        </Box>
      </Box>

      <Box
        as="section"
        className="starter-workspace"
        id="workspace"
        aria-labelledby="workspace-title"
      >
        <Box className="starter-section-heading">
          <Box>
            <Box as="p" className="starter-section-kicker">
              YOUR WORKSPACE
            </Box>
            <Box as="h2" id="workspace-title">
              A good place to start.
            </Box>
          </Box>
          <Box as="p">
            Three steps to make this project yours{layout === 'monorepo' ? ' in apps/web' : ''}.
          </Box>
        </Box>
        <Box className="starter-cards">
          <Box as="article" className="starter-card">
            <span className="starter-card-number">01 / EDIT</span>
            <Box as="h3">Make the first change</Box>
            <Box as="p">
              Open the route and replace this screen with your product. Sambl components are ready
              to use.
            </Box>
            <code>{files.route}</code>
          </Box>
          <Box as="article" className="starter-card">
            <span className="starter-card-number">02 / BUILD</span>
            <Box as="h3">Explore components</Box>
            <Box as="p">
              Ask the UI generator for a component example and paste the JSX into your route.
            </Box>
            <Box className="starter-card-command">
              <code>{inspectCommand}</code>
              <Button.Root
                size="200"
                variant="secondary"
                intent="neutral"
                aria-label="Copy component example command"
                onClick={() => void copyCommand(inspectCommand)}
              >
                <Button.Icon>
                  <CopyIcon aria-hidden="true" />
                </Button.Icon>
              </Button.Root>
            </Box>
          </Box>
          <Box as="article" className="starter-card">
            <span className="starter-card-number">03 / DESIGN</span>
            <Box as="h3">Use your design</Box>
            <Box as="p">
              Have a project contract? Import it and the integration will generate styles and types.
            </Box>
            <Box className="starter-card-command">
              <code>{designCommand}</code>
              <Button.Root
                size="200"
                variant="secondary"
                intent="neutral"
                aria-label="Copy project design command"
                onClick={() => void copyCommand(designCommand)}
              >
                <Button.Icon>
                  <CopyIcon aria-hidden="true" />
                </Button.Icon>
              </Button.Root>
            </Box>
          </Box>
        </Box>
      </Box>

      <Box as="section" className="starter-files" id="next-steps" aria-labelledby="files-title">
        <Box>
          <Box as="p" className="starter-section-kicker">
            ALREADY WIRED
          </Box>
          <Box as="h2" id="files-title">
            From source to screen.
          </Box>
          <Box as="p">
            The provider and configuration are in place. Run{' '}
            {layout === 'monorepo' ? 'from the repository root ' : ''}
            <code>{typecheckCommand}</code> and <code>{buildCommand}</code> when you are ready.
          </Box>
        </Box>
        <Box as="dl" className="starter-file-list">
          <div>
            <dt>Route</dt>
            <dd>{files.route}</dd>
          </div>
          <div>
            <dt>Design integration</dt>
            <dd>{files.config}</dd>
          </div>
          <div>
            <dt>SamblProvider</dt>
            <dd>{files.provider}</dd>
          </div>
        </Box>
      </Box>

      <Box as="footer" className="starter-footer">
        <span>Sambl UI · Your canvas is ready.</span>
        <Link href="#home">
          Back to top <ArrowRightIcon aria-hidden="true" />
        </Link>
      </Box>
    </Box>
  );
}
