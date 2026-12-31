import { Markdown } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import sampleImage from './image-example.png';
import {
  contractVariants,
  libraryMeta,
  type RuntimeVariant,
  VariantCase,
  VariantGrid,
  variantLabel,
} from './internal/variant-grid';

type MarkdownTag = 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'Paragraph' | 'Image';

const meta = {
  ...libraryMeta('Markdown'),
  title: 'Primitives/Markdown',
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<RuntimeVariant>;

function Example({ tag }: { tag: MarkdownTag }) {
  switch (tag) {
    case 'H1':
      return <Markdown.Heading1>Heading one</Markdown.Heading1>;
    case 'H2':
      return <Markdown.Heading2>Heading two</Markdown.Heading2>;
    case 'H3':
      return <Markdown.Heading3>Heading three</Markdown.Heading3>;
    case 'H4':
      return <Markdown.Heading4>Heading four</Markdown.Heading4>;
    case 'H5':
      return <Markdown.Heading5>Heading five</Markdown.Heading5>;
    case 'Paragraph':
      return <Markdown.Paragraph>Structured content uses semantic HTML.</Markdown.Paragraph>;
    case 'Image':
      return <Markdown.Image src={sampleImage} alt="Abstract colorful shapes" />;
  }
}

export const Playground: Story = {
  render: (args: RuntimeVariant) => <Example tag={args.Tag as MarkdownTag} />,
};
export const AllVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Markdown').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant)}>
          <Example tag={variant.Tag as MarkdownTag} />
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};
