import { Box, Button, Flex } from '@sambl/ui';
import type { Dispatch, SetStateAction } from 'react';
import type { Axes } from './comparison';
import { OptionControl } from './reference-controls';
import { titleCase } from './reference-format';

type View = 'preview' | 'code' | 'compare';
export function PreviewToolbar({
  view,
  setView,
  axes,
  setComparison,
  viewport,
  setViewport,
  media,
}: {
  view: View;
  setView: (v: View) => void;
  axes: Axes;
  setComparison: Dispatch<SetStateAction<string[]>>;
  viewport: string;
  setViewport: (v: string) => void;
  media: { label: string }[];
}) {
  return (
    <Flex className="ui-view-tabs" alignItems="center" gap="6px" flexWrap="wrap">
      {(['preview', 'code'] as const).map((tab) => (
        <Button.Root
          key={tab}
          size="400"
          variant={view === tab ? 'primary' : 'tertiary'}
          intent="brand"
          aria-pressed={view === tab}
          onClick={() => setView(tab)}
        >
          <Button.Label>{titleCase(tab)}</Button.Label>
        </Button.Root>
      ))}
      {Object.keys(axes).length > 0 && (
        <Button.Root
          size="400"
          intent="brand"
          variant={view === 'compare' ? 'primary' : 'tertiary'}
          aria-pressed={view === 'compare'}
          onClick={() => {
            setComparison((current) => (current.length ? current : [Object.keys(axes)[0]]));
            setView('compare');
          }}
        >
          <Button.Label>Compare</Button.Label>
        </Button.Root>
      )}
      {media.length > 0 && (
        <Box className="ui-media-select">
          <OptionControl
            label="Media"
            defaultLabel="Responsive"
            value={viewport}
            values={media.map((m) => m.label)}
            onChange={setViewport}
          />
        </Box>
      )}
    </Flex>
  );
}
