import { runUiCode, type UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { useMemo } from 'react';

export function useReferenceGeneration({
  component,
  reference,
  size,
  dimensions,
  props,
  partProps,
  parts,
  inputs,
}: {
  component: UiCodeComponentReference;
  reference: Parameters<typeof runUiCode>[1];
  size: string;
  dimensions: Record<string, string>;
  props: Record<string, string>;
  partProps: Record<string, Record<string, string>>;
  parts: string[];
  inputs: Record<string, string>;
}) {
  return useMemo(
    () =>
      runUiCode(
        {
          schemaVersion: 1,
          action: 'code',
          component: component.name,
          section: component.section,
          selection: { size: size || undefined, dimensions, props, partProps, parts, inputs },
        },
        reference,
      ),
    [component, reference, size, dimensions, props, partProps, parts, inputs],
  );
}
