import { Box, Flex, Input, Typography } from '@sambl/ui';
import { useState } from 'react';
import { CodeBlock } from './code-block';
import { CoreSizeLimits } from './core-size-limits';
import { PreviewFrame } from './preview-frame';
import { OptionControl } from './reference-controls';
import type { Source } from './reference-source';
import { SectionHeading } from './section-heading';

export const coreSections = [
  ['elements', 'Elements & composition'],
  ['styles', 'Style props & tokens'],
  ['boxSize', 'boxSize'],
  ['boxLimits', 'minBoxSize & maxBoxSize'],
  ['responsive', 'Responsive values'],
  ['parts', 'Compound parts'],
] as const;
const coreCopy = [
  'createSamblElement accepts an element or component and default styles. Board.Root gives you a surface. Tappable supplies button behavior. Later extensions override earlier defaults, and styles at the call site take precedence. Refs and events go to the underlying element.',
  'Use as to choose an element. With asChild, supply a single element that accepts a ref, className and events. Keep just one focusable target. For example, pass a button as the child of a dialog trigger.',
  'Use camelCase CSS properties in JSX or in the defaults passed to createSamblElement. Sambl resolves token keys, size aliases and typography presets before rendering. A recipe can reserve a name such as size for its own variants.',
  'ResponsiveValue accepts a single value or a map with base and the media names in your generated style-types.ts. You can also group styles under a media name. Each condition below comes from the current project. A min-width key starts at its lower bound. A max-width key stops at its upper bound.',
  'Place a part inside its matching Root to receive recipe styles. Apply spacing to a layout element and input attributes to the actual control. Input.AddonStart and AddonEnd take caller-supplied children. No icon is injected.',
  'Style only elements whose types accept SamblStyleProps. Portals, context render functions and the SamblProvider configuration boundary do not create a stylable surface. Positioners, hidden form inputs and behavior-only parts have their own prop types. createRoot, createPart and recipe scopes are internal.',
];
const styleDescriptions = [
  [
    'Spacing',
    'gap={8}  paddingInline="1rem"',
    'Numbers set pixels. Use a CSS length or a spacing token for a scale that follows the project.',
  ],
  [
    'Dimensions',
    'boxSize={40}  width="100%"',
    'boxSize sets width and height together. Width or height overrides its side at the same breakpoint. Use numbers for pixels, size tokens, or CSS lengths.',
  ],
  [
    'Unitless',
    'opacity={0.8}  flexGrow={1}',
    'Ratios and flex factors stay numeric. Zero needs no unit.',
  ],
  [
    'Color',
    'color="colors.content.neutral-primary"',
    'Pass a color token to follow the active theme. Look up project keys below.',
  ],
  [
    'Layout',
    'alignItems="center"  flexWrap="wrap"',
    'Set CSS keywords on Flex, or use HStack and VStack to choose direction.',
  ],
  [
    'Typography',
    'preset="compact.300.default"',
    'Any Sambl element can apply a project preset to its text. This also works in createSamblElement defaults. Set fontWeight or lineHeight to override a single property.',
  ],
];
export const coreText = [
  coreCopy.slice(0, 2).join(' '),
  [coreCopy[2], ...styleDescriptions.flat()].join(' '),
  'boxSize width height square dimension size tokens pixels responsive override',
  'minBoxSize maxBoxSize minWidth minHeight maxWidth maxHeight constraints minimum maximum size tokens preset createSamblElement',
  coreCopy[3],
  coreCopy.slice(4).join(' '),
];
const sample = `import { Board, Typography, createSamblElement } from '@sambl/ui';

const Surface = createSamblElement(Board.Root, {
  maxWidth: '100%',
  borderRadius: '16px',
  padding: '16px',
  background: 'colors.layer.floor-0',
});
<Surface padding="24px">
  <Typography as="h2" preset="semantic.ui-header-m.accent">
    Project overview
  </Typography>
</Surface>;`;
function boxSizeSample({ config }: Source) {
  const sizes = config.styleTokens.sizes ?? {};
  const condition = config.conditions.md
    ? 'md'
    : Object.keys(config.conditions).find((name) => /^[a-zA-Z_]\w*$/.test(name));
  const token = sizes['300']
    ? '300'
    : Object.keys(sizes).find((name) => /^[\w.-]+$/.test(name) && name !== '0');
  const base = token ? JSON.stringify(token) : '{24}';
  const alias = token && sizes[`core.size.${token}`] ? JSON.stringify(`core.size.${token}`) : base;
  const next = sizes['500'] ? '"500"' : '32';
  const responsive = condition
    ? `\n  <Box boxSize=${alias} ${condition}={{ boxSize: ${next} }} />`
    : '';
  return `import { Box } from '@sambl/ui';

<>
  <Box boxSize=${base} />${responsive}
  <Box boxSize={24} width={40} />
</>;`;
}

export function CoreGuide({ source, modes }: { source: Source; modes: Record<string, string> }) {
  const [query, setQuery] = useState('');
  const [size, setSize] = useState('');
  const { media } = source;
  const conditions = Object.entries(source.config.conditions);
  const key =
    media.filter(({ name }) => source.config.conditions[name])[1]?.name ??
    media.find(({ name }) => source.config.conditions[name])?.name ??
    conditions[0]?.[0];
  const tokens = Object.entries(source.config.styleTokens)
    .flatMap(([group, values]) => Object.keys(values).map((name) => ({ group, name })))
    .filter(({ group, name }) => `${group} ${name}`.toLowerCase().includes(query.toLowerCase()));
  const props = key ? { base: 12, [key]: '24px' } : 12;
  const group =
    key && /^[A-Za-z_][\w-]*$/.test(key)
      ? `${key}={{ gap: 16 }}`
      : `{...${JSON.stringify(key ? { [key]: { gap: 16 } } : {})}}`;

  return (
    <Box as="article" className="ui-component-detail" preset="text.250.default">
      <Box as="header" className="ui-detail-heading">
        <Typography preset="compact.250.accent">Sambl UI</Typography>
        <Typography as="h1" preset="display.500.accent">
          Core
        </Typography>
        <Typography as="p" preset="text.300.default">
          Compose elements, apply style props and use your project’s tokens and breakpoints.
        </Typography>
      </Box>
      <Box as="section" id="elements" className="ui-doc-section">
        <SectionHeading id="elements" title="Elements & composition" />
        <p>{coreCopy[0]}</p>
        <CodeBlock title="Extend an element" source={sample} />
        <p>{coreCopy[1]}</p>
      </Box>
      <Box as="section" id="styles" className="ui-doc-section">
        <SectionHeading id="styles" title="Style props & tokens" />
        <p>{coreCopy[2]}</p>
        <dl className="ui-style-guide">
          {styleDescriptions.map(([name, example, note]) => (
            <Flex key={name} flexWrap="wrap" gap="8px">
              <Typography as="dt" preset="compact.250.accent">
                {name}
              </Typography>
              <Box as="dd" margin="0">
                <code>{example}</code>
                {note}
              </Box>
            </Flex>
          ))}
        </dl>
        <CodeBlock
          defer
          title="CSS values and units"
          source={`import { Flex, Box } from '@sambl/ui';
 <Flex gap={8} width="100%" alignItems="center"><Box boxSize={24} opacity={0.8} backgroundColor="currentColor" borderRadius="50%"/>Workspace</Flex>;`}
        />
        <details>
          <summary>Look up project tokens ({tokens.length})</summary>
          <Input.Root
            aria-label="Find a token"
            placeholder="Search by category or token name"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />

          <p>
            Use a quoted key with a compatible property. For example, spacing keys work with padding
            and gap. Showing up to 24 matches.
          </p>
          <ul className="ui-pill-list">
            {tokens.slice(0, 24).map(({ group, name }) => (
              <li key={`${group}:${name}`}>
                {group} · <code>{name}</code>
              </li>
            ))}
          </ul>
        </details>
      </Box>
      <Box as="section" id="boxSize" className="ui-doc-section">
        <SectionHeading id="boxSize" title="boxSize" />
        <p>
          Set <code>width</code> and <code>height</code> together with <code>boxSize</code>. All
          three use the same <code>sizes</code> tokens from your project. Quote a token key to use
          the scale. A number sets pixels. The component’s <code>size</code> variant stays
          independent.
        </p>
        {source.config.styleTokens.sizes?.['300'] &&
          source.config.styleTokens.sizes['300'] ===
            source.config.styleTokens.sizes['core.size.300'] && (
            <p>
              In this project, <code>"300"</code> and <code>"core.size.300"</code> refer to the same
              token. At a breakpoint you can choose another token for both sides at once.
            </p>
          )}
        <Flex alignItems="center" gap={16} flexWrap="wrap">
          <Box
            aria-hidden="true"
            boxSize={24}
            background="currentColor"
            color="var(--docs-sambl)"
            borderRadius={4}
          />
          <code>24 × 24 px</code>
          <Box
            aria-hidden="true"
            boxSize={24}
            width={40}
            background="currentColor"
            color="var(--docs-value)"
            borderRadius={4}
          />
          <code>40 × 24 px</code>
        </Flex>
        <p>
          At each breakpoint, an explicit width or height overrides just that side. The last example
          changes the width to 40 pixels and keeps the height at 24.
        </p>
        <CodeBlock title="Size tokens and overrides" source={boxSizeSample(source)} />
      </Box>
      <CoreSizeLimits config={source.config} />
      <Box as="section" id="responsive" className="ui-doc-section">
        <SectionHeading id="responsive" title="Responsive values" />
        <p>{coreCopy[3]}</p>
        {key ? (
          <>
            <ul className="ui-pill-list">
              {conditions.map(([condition, rules]) => (
                <li key={condition}>
                  <code>{condition}</code> {rules[0]?.query.replace('@media ', '')}
                </li>
              ))}
            </ul>
            <p>
              Change the viewport to see the inset and spacing change at <code>{key}</code>. The
              grouped condition sets gap while the value map sets horizontal padding.
            </p>
            <OptionControl
              label="Core viewport"
              defaultLabel="Responsive"
              value={size}
              values={media.map((m) => m.label)}
              onChange={setSize}
            />
            <PreviewFrame
              size={media.find((m) => m.label === size)?.size}
              config={source.config}
              name="core"
              section="library"
              moduleKey="core"
              theme={modes.theme ?? ''}
              modes={modes}
              platform={source.config.platform}
              selection={{ rootProps: {}, partProps: {}, mediaProps: {} }}
              responsiveKey={key}
            />
            <CodeBlock
              defer
              title="Project breakpoints"
              source={`import { Flex, Box } from '@sambl/ui';\n<Flex gap={8} ${group} width="100%" border="1px solid currentColor" paddingBlock={12} paddingInline={${JSON.stringify(props)}}><Box>Workspace</Box><Box>Settings</Box></Flex>;`}
            />
          </>
        ) : (
          <p>This project defines no media conditions. Use a single value.</p>
        )}
      </Box>
      <Box as="section" id="parts" className="ui-doc-section">
        <SectionHeading id="parts" title="Compound parts" />
        <p>{coreCopy[4]}</p>
        <p>{coreCopy[5]}</p>
        <CodeBlock
          title="Inspect a part"
          source="pnpm sambl-ui-gen list --query Input.AddonStart --json"
        />
      </Box>
    </Box>
  );
}
