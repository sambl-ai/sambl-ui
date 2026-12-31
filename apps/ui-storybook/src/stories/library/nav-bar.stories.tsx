import { uiCodeApiManifest } from '@sambl/ui/ui-code-api';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  navBarPreview,
  navCenterPreview,
  navEndPreview,
  navStartPreview,
} from './internal/navigation-previews';
import {
  contractVariants,
  libraryMeta,
  type RuntimeVariant,
  VariantCase,
  VariantGrid,
  variantLabel,
} from './internal/variant-grid';

const navBarMeta = libraryMeta('Nav Bar');
const meta = {
  ...navBarMeta,
  decorators: [],
  title: 'Compositions/Nav Bar',
  parameters: {
    ...navBarMeta.parameters,
    docs: {
      description: {
        component:
          'Compose NavBar.Root with optional Start, Center, and End slots. The slots hold application content such as a back button, title, and action; NavBar does not create those controls automatically.',
      },
    },
  },
} satisfies Meta<RuntimeVariant>;
export default meta;
type Story = StoryObj<RuntimeVariant>;

export const Playground: Story = {
  render: () => navBarPreview(),
};

export const StartContent: Story = { render: () => navStartPreview({ Variant: 'Back' }) };

export const CenterPlayground: StoryObj<{ variant: string }> = {
  args: { variant: 'default' },
  argTypes: {
    variant: {
      control: 'select',
      options: uiCodeApiManifest.components['nav-bar'].partProps.Center.variant.values,
      description: 'NavBar.Center public variant prop.',
    },
  },
  render: ({ variant }) => navCenterPreview({ Variant: variant }),
};

export const CenterVariants: Story = {
  render: () => (
    <VariantGrid>
      {contractVariants('Nav Bar Center').map((variant) => (
        <VariantCase key={variantLabel(variant)} label={variantLabel(variant, ['Variant'])}>
          {navCenterPreview(variant)}
        </VariantCase>
      ))}
    </VariantGrid>
  ),
};

export const EndActions: Story = { render: () => navEndPreview({ Variant: '2 Actions' }) };
