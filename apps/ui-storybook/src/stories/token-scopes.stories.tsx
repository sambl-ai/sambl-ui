import { Box, SemanticText, Typography } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { createPortal } from 'react-dom';

const meta = {
  title: 'Foundations/Token Scopes',
  parameters: { layout: 'padded' },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function TokenSample({ id }: { id: string }) {
  return (
    <Box
      data-testid={id}
      backgroundColor="colors.background.neutral-low"
      color="colors.content.neutral-primary"
      padding="200"
    >
      <Typography preset="semantic.header-xl.accent" data-token-sample="preset">
        Heading
      </Typography>
      <SemanticText variant="header-xl" data-token-sample="recipe">
        Heading with spacing
      </SemanticText>
    </Box>
  );
}

export const NestedCollections: Story = {
  render: () => (
    <>
      <div data-theme="light">
        <TokenSample id="light" />
        <div data-theme="dark">
          <TokenSample id="dark" />
          <div data-theme="light">
            <TokenSample id="light-return" />
            <div data-theme="dark">
              <TokenSample id="dark-return" />
            </div>
          </div>
        </div>
      </div>
      {createPortal(
        <aside aria-label="Document token reference">
          <TokenSample id="document-reference" />
        </aside>,
        document.body,
      )}
    </>
  ),
};
