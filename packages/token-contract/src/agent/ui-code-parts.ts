import { UiCodeSelectionError } from './ui-code-errors';

const compositions: Record<string, readonly string[]> = {
  button: ['Icon'],
  'flex-button': ['Icon'],
  'inline-input': ['AddonStart', 'AddonEnd', 'ClearTrigger'],
  cell: ['Addon'],
  image: ['Fallback'],
  tooltip: ['Arrow'],
  dropdown: ['ItemGroup', 'Separator'],
  toast: ['Icon'],
  badge: ['Icon'],
  'rich-icon': ['Slot', 'Image', 'Stroke'],
  chips: ['Item.Icon'],
  'segmented-control': ['Item.Icon'],
  tabs: ['TriggerIcon'],
  'tab-bar': ['ItemIcon'],
  field: ['LabelEnd', 'SupportingStart', 'SupportingEnd', 'ClearTrigger'],
  input: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
  textarea: ['AddonStart', 'AddonEnd', 'ClearTrigger'],
  slider: ['Label', 'ValueText', 'MarkerGroup'],
};
export function optionalUiParts(name: string, parts: readonly string[] = []) {
  return parts.filter(
    (part) => Object.hasOwn(compositions, name) && compositions[name]?.includes(part),
  );
}
export function compatibleUiParts(parts: readonly string[]) {
  return !(parts.includes('Slot') && parts.includes('Image'));
}
export function uiPartCombinations(name: string, parts: readonly string[]) {
  const combinations: string[][] = [[]];
  for (const part of optionalUiParts(name, parts)) {
    combinations.push(
      ...combinations.map((current) => [...current, part]).filter(compatibleUiParts),
    );
  }
  return combinations.slice(1);
}
export function checkParts(
  name: string,
  available: readonly string[],
  selected: readonly string[],
) {
  // Keep older explicit CLI commands working after moving these layouts to named examples.
  if (
    name === 'select' &&
    selected.length === 1 &&
    ['CustomItem', 'ItemGroup'].includes(selected[0]) &&
    available.includes(selected[0])
  )
    return;
  const options = optionalUiParts(name, available);
  if (selected.some((p) => !options.includes(p)))
    throw new UiCodeSelectionError(
      `Selected parts cannot be composed automatically for ${name}. Choose: ${options.join(', ') || '(none)'}.`,
    );
  if (!compatibleUiParts(selected))
    throw new UiCodeSelectionError(
      `Incompatible parts for ${name}: ${selected.join(', ')}. Choose one part per position.`,
    );
}
