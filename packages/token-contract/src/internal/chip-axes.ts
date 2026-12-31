/** Closed public choices. Projects may restrict an axis or omit it entirely. */
export const chipIntents = ['brand', 'neutral'];
export const chipLayouts = ['wrap', 'single-row'];
export const validChipChoices = (values: unknown, allowed: readonly string[]) =>
  values === undefined ||
  (Array.isArray(values) && values.length > 0 && values.every((value) => allowed.includes(value)));

type ChipAxes = {
  name: string;
  dimensionValues?: Record<string, readonly string[]>;
  partProps?: Record<string, Record<string, { values: readonly string[] }>>;
  publicProps?: Record<string, { values: readonly string[] }>;
};

export const invalidChipAxes = (row: ChipAxes) => {
  if (row?.name !== 'chip' && row?.name !== 'chips') return undefined;
  if (
    !validChipChoices(row.dimensionValues?.intent, chipIntents) ||
    !validChipChoices(row.partProps?.Item?.intent?.values, chipIntents) ||
    !validChipChoices(row.publicProps?.intent?.values, chipIntents)
  )
    return 'Chips.Root and Chips.Item intent must be brand or neutral.';
  if (
    row.name === 'chips' &&
    (!validChipChoices(row.dimensionValues?.layout, chipLayouts) ||
      !validChipChoices(row.publicProps?.layout?.values, chipLayouts))
  )
    return 'Chips.Root layout must be wrap or single-row.';
  return undefined;
};
