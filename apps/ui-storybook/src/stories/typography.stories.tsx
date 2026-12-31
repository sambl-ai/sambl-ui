import { Typography, type TypographyPreset, useSamblSystem } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Typography',
  parameters: {
    docs: {
      description: {
        component:
          'Each preset is generated from semantic.typography in the active token contract.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Accent: Story = {
  render: () => <Typography preset="compact.300.accent">Compact accent preset</Typography>,
};

function PresetList() {
  const { typography } = useSamblSystem();
  const presets = Object.keys(typography ?? {}).sort() as TypographyPreset[];
  return (
    <div className="story-stack">
      {presets.map((preset) => (
        <div key={preset} className="story-row">
          <code>{preset}</code>
          <Typography preset={preset}>The quick brown fox jumps over the lazy dog.</Typography>
        </div>
      ))}
    </div>
  );
}

export const AllPresets: Story = { render: () => <PresetList /> };
