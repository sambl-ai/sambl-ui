import type { TokenContractV1 } from '@sambl/token-contract';
import type { UiConfig } from '../../types';

// Deliberate API defaults; only axes/values declared by the active contract are retained.
const defaults: Record<string, Record<string, string>> = {
  button: { size: '700', variant: 'primary', intent: 'brand' },
  input: { size: '600' },
  'inline-input': { size: '900' },
  textarea: { size: '600' },
  checkbox: { size: '600' },
  radio: { size: '600' },
  switch: { size: '600' },
  badge: { size: '600', variant: 'primary', intent: 'neutral' },
  pimple: { size: '700', tone: 'negroni' },
  loader: { variant: 'tone', tone: 'brand' },
  'rich-icon': { size: '900' },
  'flex-button': { size: '600', intent: 'brand' },
  chip: { size: '700', intent: 'brand' },
  chips: { size: '700' },
  segment: { size: '700' },
  'segmented-control': { size: '700' },
  tab: { size: '700' },
  'list-item': { size: '600' },
  'shared-list': { size: '600' },
  'shared-field-shell': { size: '600' },
  'semantic-text': { variant: 'header-xl' },
  separator: { size: '100' },
  markdown: { tag: 'h1' },
  'progress-bar': { tone: 'brand' },
  slider: { tone: 'brand' },
  snackbar: { intent: 'neutral' },
};

export const applyStarterDefaults = (
  components: NonNullable<UiConfig['components']>,
  contract: TokenContractV1,
): void => {
  for (const [name, values] of Object.entries(defaults)) {
    const component = name.startsWith('shared-')
      ? contract.components.shared?.[name.slice(7)]
      : contract.components.items[name];
    if (!component) continue;
    const supported = Object.fromEntries(
      Object.entries(values).filter(([axis, value]) =>
        axis === 'size'
          ? Object.hasOwn(component.size, value)
          : component.dimensions?.[axis]?.includes(value),
      ),
    );
    components[name] = {
      ...components[name],
      defaultVariants: { ...supported, ...components[name]?.defaultVariants },
    };
  }
};
