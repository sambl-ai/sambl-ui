import { FolderIcon, FolderOpenIcon } from '@sambl/icons/mono';
import { Cell, RichIcon } from '@sambl/ui';
import type { ReactElement } from 'react';

type Preset = 'local' | 'shared';
const presets = {
  local: {
    title: 'On this device',
    detail: 'Keep an encrypted copy here',
    icon: <FolderIcon />,
  },
  shared: {
    title: 'Shared workspace',
    detail: 'Available to your team',
    icon: <FolderOpenIcon />,
  },
} satisfies Record<Preset, { title: string; detail: string; icon: ReactElement }>;

type Appearance =
  | { preset: Preset; icon?: never; title?: never; detail?: never }
  | { preset?: never; icon: ReactElement; title: string; detail?: string };

export type BackupDestinationCellProps = Appearance & {
  id: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: (id: string) => void;
};

export function BackupDestinationCell(props: BackupDestinationCellProps) {
  const content = props.preset ? presets[props.preset] : props;
  const { id, selected, disabled = false, onSelect } = props;
  return (
    <Cell.Root asChild size="md">
      <button
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => onSelect(id)}
      >
        <Cell.Addon aria-hidden="true">
          <RichIcon.Root size="500" shape="squircle">
            <RichIcon.MaskedContent>
              <RichIcon.Graphic>{content.icon}</RichIcon.Graphic>
            </RichIcon.MaskedContent>
          </RichIcon.Root>
        </Cell.Addon>
        <Cell.Content>
          <strong>{content.title}</strong>
          {content.detail && <span>{content.detail}</span>}
        </Cell.Content>
      </button>
    </Cell.Root>
  );
}
