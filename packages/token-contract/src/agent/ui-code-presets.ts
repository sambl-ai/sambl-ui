import type { TokenContractV1 } from '../contracts';
import { collectTokenLeafEntries } from '../internal/tokens';
import { UiCodeNeedsInputError } from './ui-code-errors';

export function presetsOf(contract: TokenContractV1) {
  return [
    ...new Set(
      collectTokenLeafEntries(contract.semantic.typography ?? {})
        .map(({ path }) => path.split('.').slice(0, -1).join('.'))
        .filter(Boolean),
    ),
  ].sort();
}
export function examplePreset(reference: {
  publicProps?: Record<string, { values: readonly string[] }>;
}) {
  const values = reference.publicProps?.preset?.values;
  const preset = values?.find((v) => v === 'compact.300.default') ?? values?.[0];
  if (!preset) throw new UiCodeNeedsInputError('Typography requires a project typography preset.');
  return preset;
}

export function actionTextPart(name: string) {
  if (name === 'button') return 'Label';
  if (name === 'flex-button') return 'Content';
  return undefined;
}
