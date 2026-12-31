import * as ColorIcons from '@sambl/icons/color';
import * as MonoIcons from '@sambl/icons/mono';
import { Box } from '@sambl/ui';
import type { Meta, StoryObj } from '@storybook/react-vite';

const { CheckIcon, ChevronDownIcon, CloseIcon, PlusIcon } = MonoIcons;
const { SamblMarkIcon } = ColorIcons;

const meta = {
  title: 'Components/Icons',
  parameters: {
    docs: {
      description: {
        component:
          'Пакет сгенерирован из raw-icons и включает пиктограммы и логотипы со страницы Icons в Figma. Монохромные иконки наследуют currentColor. Цветные SVG сохраняют исходные цвета.',
      },
    },
  },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const packs = [
  ['@sambl/icons/mono', MonoIcons],
  ['@sambl/icons/color', ColorIcons],
] as const;

export const Catalog: Story = {
  render: () => (
    <Box display="grid" gap="2rem">
      {packs.map(([path, icons]) => (
        <Box key={path} as="section" aria-label={path}>
          <Box as="h2" fontSize="1rem">
            {path}
          </Box>
          <Box
            display="grid"
            gridTemplateColumns="repeat(auto-fill, minmax(min(100%, 10rem), 1fr))"
            gap="1rem"
            width="100%"
          >
            {Object.entries(icons).map(([name, Component]) => (
              <Box
                key={name}
                alignItems="center"
                display="grid"
                gap="0.5rem"
                justifyItems="center"
                minHeight={72}
                overflowWrap="anywhere"
                textAlign="center"
              >
                <Component
                  {...(name === 'LogoSamblFullColorIcon'
                    ? { width: 106, height: 24 }
                    : { size: 24 })}
                  title={name}
                />
                <Box as="code" fontSize={11}>
                  {name}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  ),
};

export const Monochrome: Story = {
  render: () => (
    <div className="story-row">
      <Box as="span" className="story-icon" color="#3269d1">
        <CheckIcon size={24} title="Check" />
        Blue
      </Box>
      <Box as="span" className="story-icon" color="#b93b67">
        <CloseIcon size={24} title="Close" />
        Pink
      </Box>
      <Box as="span" className="story-icon" color="#27734b">
        <PlusIcon size={24} title="Add" />
        Green
      </Box>
      <ChevronDownIcon size={24} title="Expand" />
    </div>
  ),
};

export const PreserveColorMode: Story = {
  render: () => (
    <div className="story-stack">
      <p>
        Sambl Mark сгенерирован из <code>raw-icons/color</code> с сохранёнными SVG fill. Внешний
        <code>color</code> не заменяет эти краски.
      </p>
      <Box as="span" className="story-icon" color="#27734b">
        <SamblMarkIcon size={40} title="Sambl Mark" />
        Original colors stay unchanged
      </Box>
      <code>
        sambl-icons --input raw-icons/color --output src/icons/color --color-mode preserve
      </code>
    </div>
  ),
};
