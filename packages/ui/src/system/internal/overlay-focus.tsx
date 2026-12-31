import { useEnvironmentContext } from '@ark-ui/react/environment';
import { createContext, type ReactNode, useEffect, useState } from 'react';

export const PointerFocus = createContext(false);

// A portal can mount after the trigger click. Track the input before Ark moves
// focus programmatically, which can match :focus-visible even after a click.
export function OverlayFocus({ children }: { children: ReactNode }) {
  const { getDocument } = useEnvironmentContext();
  const [pointer, setPointer] = useState(false);
  useEffect(() => {
    const doc = getDocument();
    const onPointer = () => setPointer(true);
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        event.key.length === 1 ||
        [
          'Tab',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Home',
          'End',
          'PageUp',
          'PageDown',
          'Enter',
          'Backspace',
        ].includes(event.key)
      )
        setPointer(false);
    };
    doc.addEventListener('pointerdown', onPointer, true);
    doc.addEventListener('keydown', onKey, true);
    return () => {
      doc.removeEventListener('pointerdown', onPointer, true);
      doc.removeEventListener('keydown', onKey, true);
    };
  }, [getDocument]);
  return <PointerFocus.Provider value={pointer}>{children}</PointerFocus.Provider>;
}
