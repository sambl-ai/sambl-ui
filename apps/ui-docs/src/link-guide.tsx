import { runUiCode } from '@sambl/token-contract/ui-code';
import { Typography, VStack } from '@sambl/ui';
import { CodeBlock } from './code-block';
import type { Source } from './reference-source';

export function LinkGuide({ source }: { source: Source }) {
  return (
    <VStack gap="16px">
      <Typography as="h3" preset="text.350.accent">
        Client-side navigation
      </Typography>
      <Typography as="p" preset="text.250.default">
        Use <code>asChild</code> with a single router link. Sambl applies its styles to the same
        anchor. Keep the destination, prefetch and navigation options on the child.
      </Typography>
      {(['next', 'tanstack'] as const).map((router) => {
        const result = runUiCode(
          {
            schemaVersion: 1,
            action: 'code',
            component: 'link',
            selection: { inputs: { router } },
          },
          source.reference,
        );
        const data = result.ok ? result.data : null;
        if (!data || typeof data !== 'object' || !('code' in data) || typeof data.code !== 'string')
          return null;
        return (
          <VStack key={router} gap="8px">
            <Typography as="p" preset="text.250.default">
              {router === 'next'
                ? 'In the Next.js App Router, use this in a Client Component. Set href on NextLink.'
                : 'Render inside RouterProvider. Set to, params and search on RouterLink to keep route type checking.'}
            </Typography>
            <CodeBlock
              title={router === 'next' ? 'Next.js' : 'TanStack Router'}
              source={data.code}
            />
            <CodeBlock
              title="CLI command"
              source={`pnpm sambl-ui-gen code link --input router=${router}`}
            />
          </VStack>
        );
      })}
    </VStack>
  );
}
