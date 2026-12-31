import { useRef } from 'react';
import { useFieldState, useFieldValue } from '../field-value-context';

/** Supply the same clear/value behavior to editors outside Field.Root. */
export function useStandaloneFieldValue() {
  const ref = useRef<HTMLDivElement | null>(null);
  const local = useFieldState(ref, undefined, false);
  const field = useFieldValue();
  return { ref, value: field ?? local };
}
