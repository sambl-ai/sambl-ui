import { lazy } from 'react';
import { liveModules } from './generated/live-index';
import type { PreviewSelection } from './preview-selection';

// The component may suspend on its first render. Its lazy type must survive retries.
const examples = new Map(Object.entries(liveModules).map(([key, load]) => [key, lazy(load)]));
const emptySelection: PreviewSelection = { rootProps: {}, partProps: {}, mediaProps: {} };

export function LiveExample({
  name,
  section,
  moduleKey,
  selection = emptySelection,
}: {
  name: string;
  section: string;
  moduleKey?: string;
  selection?: PreviewSelection;
}) {
  // A project can promote a library primitive to an item or a shared recipe.
  // Match the public family and exact composition, never a different variant.
  const key = moduleKey ?? `${section}:${name}`;
  const family = key.slice(key.indexOf(':') + 1);
  const Example =
    examples.get(key) ??
    ['items', 'shared', 'library'].map((group) => examples.get(`${group}:${family}`)).find(Boolean);
  if (!Example) return <output>No live template is available for this entry.</output>;
  return (
    <div
      className="ui-example"
      data-layout={
        [
          'accordion',
          'cell',
          'list',
          'nav-bar',
          'tab-bar',
          'separator',
          'select',
          'input',
          'textarea',
          'field',
          'icon',
        ].includes(name)
          ? 'wide'
          : name === 'image' || name === 'markdown'
            ? 'image'
            : 'center'
      }
    >
      <Example key={JSON.stringify(selection.sliderOptions)} {...selection} />
    </div>
  );
}
