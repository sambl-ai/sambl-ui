import { Box, Flex, Icon, Link, RichIcon, Typography } from '@sambl/ui';
import { CodeBlock } from './code-block';
import { SectionHeading } from './section-heading';

const examples = [
  { shape: 'circle', label: 'Add', path: 'M12 5v14M5 12h14' },
  { shape: 'squircle', label: 'Done', path: 'm4 12 5 5 11-11' },
  { shape: 'rectangle', label: 'Next', path: 'm9 5 7 7-7 7' },
] as const;
function IconShapes() {
  return (
    <>
      <Flex gap="24px" flexWrap="wrap">
        {examples.map(({ shape, path, label }) => (
          <Flex key={shape} gap="6px" alignItems="center" flexDirection="column">
            <RichIcon.Root size="600" shape={shape}>
              <RichIcon.MaskedContent>
                <RichIcon.Graphic>
                  <Icon title={label} viewBox="0 0 24 24">
                    <path
                      d={path}
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </Icon>
                </RichIcon.Graphic>
              </RichIcon.MaskedContent>
            </RichIcon.Root>
            <Typography preset="compact.200.default">{shape}</Typography>
          </Flex>
        ))}
      </Flex>
      <CodeBlock
        title="Mask an icon"
        source={`import { Icon, RichIcon } from '@sambl/ui';

<RichIcon.Root shape="squircle" size="600">
  <RichIcon.MaskedContent>
    <RichIcon.Graphic>
      <Icon title="Done" viewBox="0 0 24 24">
        <path d="${examples[1].path}" fill="none" stroke="currentColor" strokeWidth={2} />
      </Icon>
    </RichIcon.Graphic>
  </RichIcon.MaskedContent>
</RichIcon.Root>`}
      />
    </>
  );
}
const iconCopy = {
  stockTitle: 'Start with the Sambl pack',
  setup:
    'Use @sambl/icons alongside React and @sambl/ui. Only install @sambl/icons-generator when converting your own SVGs.',
  install: { title: 'Install the Sambl icon pack', source: 'pnpm add @sambl/icons' },
  generator: {
    title: 'Install the optional generator',
    source: 'pnpm add -D @sambl/icons-generator',
  },
  stock: {
    title: 'Import the icons you use',
    source: `import { PlusIcon } from '@sambl/icons/mono';
import { LogoSamblColorIcon } from '@sambl/icons/color';

<PlusIcon size={24} title="Add" />;
<LogoSamblColorIcon size={24} title="Sambl" />;`,
  },
  composition: {
    title: 'One SVG per icon part',
    source: `import { Button } from '@sambl/ui';
import { PlusIcon, ChevronRightIcon } from '@sambl/icons';

<Button.Root size="600">
  <Button.Icon><PlusIcon /></Button.Icon>
  <Button.Label>Add project</Button.Label>
  <Button.Icon as={ChevronRightIcon} />
</Button.Root>;`,
  },
  parts:
    'Pass one icon as a child or supply its component with as. Both forms apply the recipe to the SVG itself. A custom icon must forward className and ref to its SVG. Set size on the icon for a deliberate override.',
  projectTitle: 'Generate a project pack',
  svg: 'into raw-icons. The diamond distinguishes the project glyph from the standard plus. Run Icons Generator in the app root. It writes plus.tsx and index.ts to src/icons. Monochrome uses currentColor. Add --color-mode preserve to keep the source paints.',
  generate: {
    title: 'Generate from SVG',
    source: 'pnpm sambl-icons --input ./raw-icons --output ./src/icons',
  },
  project: {
    title: 'Project icon in src/Example.tsx',
    source: 'import { PlusIcon } from \'./icons\';\n\n<PlusIcon size={24} title="Add" />;',
  },
  hybridTitle: 'Use both packs',
  hybrid:
    'All packs groups icons by import path and shows each export name. Choose Monochrome for @sambl/icons/mono, which inherits currentColor, or Color for @sambl/icons/color, which preserves the original fills. The root @sambl/icons exports both sets. Use Project icon for your own generated module.',
} as const;
export const iconText = Object.values(iconCopy)
  .flatMap((item) => (typeof item === 'string' ? [item] : [item.title, item.source]))
  .join(' ')
  .replace(/\s+/g, ' ');
export function IconGuide({ showMasks }: { showMasks: boolean }) {
  return (
    <Box id="icons" as="section" className="ui-doc-section">
      <SectionHeading id="icons" title="Icon packs" />
      {showMasks && <IconShapes />}
      <Typography as="h3" preset="compact.300.accent">
        {iconCopy.stockTitle}
      </Typography>
      <p>{iconCopy.setup}</p>
      <CodeBlock {...iconCopy.install} />
      <CodeBlock {...iconCopy.stock} />
      <p>{iconCopy.parts}</p>
      <CodeBlock {...iconCopy.composition} />
      <Typography as="h3" preset="compact.300.accent">
        {iconCopy.projectTitle}
      </Typography>
      <p>
        Download{' '}
        <Link href="/plus.svg" download="plus.svg">
          plus.svg
        </Link>{' '}
        {iconCopy.svg}
      </p>
      <CodeBlock {...iconCopy.generator} />
      <CodeBlock {...iconCopy.generate} />
      <CodeBlock {...iconCopy.project} />
      <Typography as="h3" preset="compact.300.accent">
        {iconCopy.hybridTitle}
      </Typography>
      <p>{iconCopy.hybrid}</p>
    </Box>
  );
}
