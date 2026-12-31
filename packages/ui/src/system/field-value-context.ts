import {
  createContext,
  type RefObject,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

type Editor = HTMLInputElement | HTMLTextAreaElement;

export type FieldSupportingContext = {
  /** Original validation result supplied to Field.Root. Narrow it to the validator's model. */
  error?: unknown;
  invalid: boolean;
  value: string;
  count: number;
  maxLength?: number;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
};

type FieldValue = {
  context: FieldSupportingContext;
  clear: () => void;
  sync: () => void;
};

export const FieldValueContext = createContext<FieldValue | null>(null);

export function useFieldValue() {
  return useContext(FieldValueContext);
}

// A controlled editor or a mask can update without a render of the outer Field.
export function useSyncFieldValue() {
  const field = useFieldValue();
  useLayoutEffect(() => field?.sync());
}

function readEditor(root: HTMLElement | null) {
  const editor =
    root?.querySelector<Editor>(
      'input[data-scope="field"][data-part="input"], textarea[data-scope="field"][data-part="textarea"]',
    ) ?? root?.querySelector<Editor>('input, textarea');
  return {
    editor,
    value: editor?.value ?? '',
    maxLength: editor && editor.maxLength >= 0 ? editor.maxLength : undefined,
    disabled: editor?.matches(':disabled') ?? false,
    readOnly: editor?.readOnly ?? false,
    required: editor?.required ?? false,
  };
}

function clearEditor(editor?: Editor | null) {
  if (!editor?.value || editor.matches(':disabled') || editor.readOnly) return;
  // Use the native setter so React sees a change and the editor's mask and handlers run once.
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(editor), 'value')?.set;
  setter?.call(editor, '');
  editor.dispatchEvent(new Event('input', { bubbles: true }));
  editor.focus();
}

export function useFieldState(
  root: RefObject<HTMLElement | null>,
  error: unknown,
  invalid: boolean,
): FieldValue {
  const [snapshot, setSnapshot] = useState(() => readEditor(null));
  const sync = useCallback(() => {
    const next = readEditor(root.current);
    setSnapshot((current) =>
      current.editor === next.editor &&
      current.value === next.value &&
      current.maxLength === next.maxLength &&
      current.disabled === next.disabled &&
      current.readOnly === next.readOnly &&
      current.required === next.required
        ? current
        : next,
    );
  }, [root]);
  useLayoutEffect(sync);
  const { editor, ...state } = snapshot;
  const form = editor?.form;
  useLayoutEffect(() => {
    if (!form) return;
    const onReset = () => queueMicrotask(sync);
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [form, sync]);
  return {
    context: { ...state, error, invalid, count: state.value.length },
    clear: () => clearEditor(editor),
    sync,
  };
}
