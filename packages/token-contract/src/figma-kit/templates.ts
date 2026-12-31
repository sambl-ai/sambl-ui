import type { Bindings, LayerBindings } from './bindings';
import type { FigmaKitLayer as Layer } from './types';

type Layout = {
  axes: Record<string, string>;
  recipe: string;
  styles: { text?: string; value?: string };
} & LayerBindings;
const frame = (name: string, bindings: Bindings, children: Layer[] = []): Layer => ({
  name,
  bindings,
  kind: 'frame',
  children,
});
const text = (name: string, bindings: Bindings, textStyle?: string, content = name): Layer => ({
  name,
  kind: 'text',
  bindings,
  text: content,
  textProperty: name,
  textStyle,
});
const optionalIcon = (side: 'Start' | 'End', bindings: Bindings): Layer => ({
  name: `Icon ${side}`,
  kind: 'icon',
  hidden: true,
  visibleProperty: `Has Icon ${side}`,
  bindings,
});
function compensation(side: 'Start' | 'End', bindings: Bindings): Layer {
  const name = `Compensation ${side}`;
  const opposite = side === 'Start' ? 'End' : 'Start';
  return {
    ...frame(`${name} Wrapper`, {}, [
      { ...frame(name, bindings), visibleProperty: `Has Icon ${opposite}`, hidden: true },
    ]),
    visibleProperty: 'Has Label',
  };
}
const neutral = 'semantic.colors.content.neutral-primary';
function action({ recipe, axes, bind, ink, styles }: Layout): Layer {
  const contentInk = ink('content', 'label', neutral);
  const icon = { ...bind('icon'), ...contentInk };
  const root = bind('root');
  if (axes.interaction === 'loading')
    return frame('Root', root, [{ name: 'Loader', kind: 'icon', icon: 'spinner', bindings: icon }]);
  const flexible = recipe === 'flex-button';
  const label = text(flexible ? 'Content' : 'Label', contentInk, styles.text);
  const labelWrapper = {
    ...frame('Label Wrapper', bind('label'), [label]),
    visibleProperty: 'Has Label',
  };
  const row = [
    optionalIcon('Start', icon),
    flexible ? label : labelWrapper,
    optionalIcon('End', icon),
  ];
  if (flexible) return frame('Root', root, row);
  const content = frame('Content', bind('content'), row);
  const width = bind('compensation');
  return frame(
    'Root',
    root,
    width.width ? [compensation('Start', width), content, compensation('End', width)] : [content],
  );
}

function input({ recipe, bind, ink, styles, axes }: Layout): Layer {
  const name = axes.fill === 'filled' ? 'Value' : 'Placeholder';
  const control = text(name, ink(name.toLowerCase(), neutral), styles.text);
  const addon = {
    ...optionalIcon('Start', { ...bind('icon'), ...ink('value', neutral) }),
    icon: 'search' as const,
    name: 'AddonStart',
    visibleProperty: 'Has AddonStart',
  };
  return {
    ...frame('Root', bind('root'), recipe === 'textarea' ? [control] : [addon, control]),
    align: 'start',
  };
}

function toggle({ recipe, bind, ink, axes }: Layout): Layer {
  const root = bind('root');
  if (recipe === 'switch') {
    const knob: Layer = {
      name: 'Knob',
      kind: 'ellipse',
      bindings: Object.fromEntries(
        Object.entries(bind('knob')).filter(([key]) => key !== 'cornerRadius'),
      ),
    };
    return {
      ...frame('Root', root, [knob]),
      align: axes.activation === 'on' ? 'end' : 'start',
    };
  }
  if (recipe === 'radio') {
    const dot: Layer = { name: 'Dot', kind: 'ellipse', bindings: ink('icon') };
    const icon = frame('Icon', bind('icon'), [dot]);
    return frame('Root', root, axes.selection === 'checked' ? [icon] : []);
  }
  const check: Layer = {
    name: 'Icon',
    kind: 'icon',
    icon: 'check',
    bindings: { ...bind('icon'), ...ink('icon') },
  };
  return frame('Root', root, axes.selection === 'checked' ? [check] : []);
}
function link({ bind, ink, styles, axes }: Layout): Layer {
  const fill = ink('semantic.colors.content.brand-primary', neutral);
  const icon = { ...bind('icon'), ...fill };
  const label = text('Text', fill, styles.text, 'Link');
  const center: Layer = { ...frame('Content', {}, [label]), direction: 'vertical' };
  if (axes.interaction === 'hover')
    center.children?.push(frame('Underline', { ...bind('underline'), ...fill }));
  return frame('Root', bind('root'), [
    optionalIcon('Start', icon),
    center,
    optionalIcon('End', icon),
  ]);
}
function semanticText({ bind, ink, styles }: Layout): Layer {
  return frame('Root', bind('root'), [text('Text', ink(neutral), styles.text)]);
}
function pimple({ bind, ink, styles }: Layout): Layer {
  return frame(
    'Root',
    bind('root'),
    styles.text ? [text('Label', ink('label'), styles.text, '2')] : [],
  );
}
function richIcon({ bind, ink }: Layout): Layer {
  return frame('Root', bind('root'), [
    { name: 'Graphic', kind: 'icon', bindings: { ...bind('icon'), ...ink(neutral) } },
  ]);
}
// Logical family keys remain stable when the project changes its Figma names.
export const templates = new Map<string, [string, (context: Layout) => Layer]>([
  ['button', ['Button', action]],
  ['flex-button', ['FlexButton', action]],
  ['inline-input', ['InlineInput', input]],
  ['badge', ['Badge', action]],
  ['pimple', ['Pimple', pimple]],
  ['radio', ['Radio', toggle]],
  ['checkbox', ['Checkbox', toggle]],
  ['switch', ['Switch', toggle]],
  ['semantic-text', ['SemanticText', semanticText]],
  ['link', ['Link', link]],
  ['rich-icon', ['RichIcon', richIcon]],
]);
