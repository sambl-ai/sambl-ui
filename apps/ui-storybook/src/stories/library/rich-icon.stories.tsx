import { PlusIcon } from '@sambl/icons';
import { Flex, RichIcon, type RichIconShapePath } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import sampleImage from './image-example.png';
import { RichIconExample, RichIconOptionalExamples } from './internal/foundation-examples';
import { libraryMeta, type RuntimeVariant, VariantMatrix } from './internal/variant-grid';

const leaf: RichIconShapePath = { path: 'M0 80V24Q0 0 24 0H80V56Q80 80 56 80Z' };
const message: RichIconShapePath = {
  path: 'M0 0H48Q80 0 80 32V80L68 68C52 84 28 82 12 66C-4 50-4 28 12 12Z',
};
const butterfly: RichIconShapePath = {
  path: 'M40 24C40-8 0-8 0 24V56C0 88 40 88 40 56C40 88 80 88 80 56V24C80-8 40-8 40 24Z',
};

const meta = {
  ...libraryMeta('Rich Icon'),
  title: 'Primitives/Rich Icon',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => <RichIconExample variant={args} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantMatrix name="Rich Icon">
      {(variant) => <RichIconExample variant={variant} />}
    </VariantMatrix>
  ),
};

export const OptionalParts: Story = {
  render: (args) => <RichIconOptionalExamples variant={args} />,
};

export const CustomStroke: Story = {
  render: () => (
    <RichIcon.Root size="900" shape={leaf} stroke="black" strokeWidth={4}>
      <RichIcon.MaskedContent>
        <RichIcon.Graphic>
          <PlusIcon data-testid="graphic" aria-hidden="true" />
        </RichIcon.Graphic>
      </RichIcon.MaskedContent>
      <RichIcon.Stroke data-testid="custom-stroke" />
    </RichIcon.Root>
  ),
};

export const CustomShapes: Story = {
  render: () => (
    <Flex alignItems="center" gap={32} padding={8}>
      <RichIcon.Root size="900" shape={message} backgroundColor="#6ac946">
        <RichIcon.MaskedContent>
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="blue" strokeWidth={6} />
      </RichIcon.Root>
      <RichIcon.Root size="900" shape={message} backgroundColor="#ee5260">
        <RichIcon.MaskedContent>
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
      </RichIcon.Root>
      <RichIcon.Root size="900" shape={butterfly}>
        <RichIcon.MaskedContent>
          <RichIcon.Image src={sampleImage} alt="" />
          <RichIcon.Graphic>
            <PlusIcon aria-hidden="true" />
          </RichIcon.Graphic>
        </RichIcon.MaskedContent>
        <RichIcon.Stroke stroke="#56b247" strokeWidth={4} />
      </RichIcon.Root>
      {(['400', '700', '900'] as const).map((size) => (
        <RichIcon.Root key={size} size={size} shape={leaf}>
          <RichIcon.MaskedContent>
            <RichIcon.Graphic>
              <PlusIcon aria-hidden="true" />
            </RichIcon.Graphic>
          </RichIcon.MaskedContent>
          <RichIcon.Stroke data-testid="scaled-outline" stroke="black" strokeWidth={2} />
        </RichIcon.Root>
      ))}
    </Flex>
  ),
};
