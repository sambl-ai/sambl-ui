import { Box, createSamblElement, Flex } from '@sambl/ui';
import { CodeBlock } from './code-block';
import type { Source } from './reference-source';
import { SectionHeading } from './section-heading';

const Sample = createSamblElement('span', {
  preset: 'text.250.default',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  boxSize: 48,
  minBoxSize: 32,
  maxBoxSize: 64,
  borderRadius: 8,
  boxShadow: 'inset 0 0 0 1px var(--docs-sambl)',
});

function example(config: Source['config']) {
  const sizes = config.styleTokens.sizes ?? {};
  const key = config.conditions.md
    ? 'md'
    : Object.keys(config.conditions).find((k) => /^[a-zA-Z_]\w*$/.test(k));
  const minimum = sizes['300'] ? "'300'" : '32';
  const maximum = sizes['500'] ? "'500'" : '64';
  const responsive = key
    ? `\n  <Box minBoxSize={{ base: 16, ${key}: ${minimum} }} ${key}={{ maxBoxSize: ${maximum} }} />`
    : '';
  return `import { createSamblElement${key ? ', Box' : ''} } from '@sambl/ui';

const Sample = createSamblElement('span', {
  preset: 'text.250.default',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  boxSize: 48,
  minBoxSize: 32,
  maxBoxSize: 64,
  borderRadius: 8,
  boxShadow: 'inset 0 0 0 1px currentColor',
});

<>
  <Sample boxSize={16}>Aa</Sample>
  <Sample>Aa</Sample>
  <Sample boxSize={96}>Aa</Sample>
  <Sample boxSize={96} maxWidth={80}>Aa</Sample>${responsive}
</>;`;
}

export function CoreSizeLimits({ config }: Pick<Source, 'config'>) {
  return (
    <Box as="section" id="boxLimits" className="ui-doc-section">
      <SectionHeading id="boxLimits" title="minBoxSize & maxBoxSize" />
      <p>
        <code>minBoxSize</code> sets <code>minWidth</code> and <code>minHeight</code>.{' '}
        <code>maxBoxSize</code> sets <code>maxWidth</code> and <code>maxHeight</code>. Both accept
        the same size tokens, CSS lengths and responsive values as <code>boxSize</code>.
      </p>
      <p>
        These samples share a typography preset and a default size of 48 px. The limits keep each
        side between 32 and 64 px. In the last sample, an explicit <code>maxWidth</code> changes
        only the horizontal limit.
      </p>
      <Flex alignItems="flex-end" gap={24} flexWrap="wrap">
        {[
          { boxSize: 16, label: '16 → 32 × 32' },
          { label: '48 × 48' },
          { boxSize: 96, label: '96 → 64 × 64' },
          { boxSize: 96, maxWidth: 80, label: '96 → 80 × 64' },
        ].map(({ label, ...props }) => (
          <Flex key={label} flexDirection="column" alignItems="center" gap={8}>
            <Sample aria-hidden="true" {...props}>
              Aa
            </Sample>
            <code>{label}</code>
          </Flex>
        ))}
      </Flex>
      <CodeBlock title="Defaults and size limits" source={example(config)} />
    </Box>
  );
}
