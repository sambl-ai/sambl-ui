import {
  createContext,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { recipe as textareaRecipe } from '../../generated/recipes/textarea';
import { ClearTrigger } from '../../system/field-clear-trigger';
import { ControlOverrides, useControlProps, useControlStates } from '../../system/field-control';
import { FieldValueContext } from '../../system/field-value-context';
import {
  type InputAddonProps,
  InputAddonProvider,
  resolveSymbolPlacement,
  splitInputChildren,
  useInputAddonContext,
  useInputAddonProps,
  useInputRootProps,
} from '../../system/input-addon';
import { MaskControl, type MaskControlProps } from '../../system/input-mask';
import { useStandaloneFieldValue } from '../../system/internal/use-standalone-field-value';
import { InputSizeContext } from '../../system/recipe-context';
import { createPart, createRoot } from '../../system/recipe-parts';
import type { SamblElementProps } from '../../system/style-props.types';
import type { TextareaRootProps } from './textarea.types';

const RecipeRoot = createRoot('textarea', 'div', 'root', textareaRecipe);
const RecipeControl = createPart('textarea', 'value', 'textarea');
const RecipeAddon = createPart('textarea', 'addon', 'span');
const RootStateContext = createContext<{
  invalid?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
}>({});
const AutoResizeContext = createContext<() => void>(() => {});

function Root({ invalid, children, className, size: ownSize, ref, ...props }: TextareaRootProps) {
  const outer = useContext(InputSizeContext);
  const parent = useContext(ControlOverrides);
  const state = useControlStates({
    invalid,
    disabled: props.disabled,
    readOnly: props.readOnly,
    required: props.required,
    'aria-invalid': props['aria-invalid'],
  });
  const size = ownSize ?? ((parent.size ?? outer) as TextareaRootProps['size']);
  const standalone = useStandaloneFieldValue();
  const { visual, editor } = useInputRootProps(props);
  const editorProps = { ...editor, ref };
  const parts = splitInputChildren(children, AddonStart, AddonEnd, ClearTrigger);
  return (
    <InputAddonProvider
      source={
        <>
          {children}
          <Control {...editorProps} />
        </>
      }
      controlType={Control}
      startType={AddonStart}
      endType={AddonEnd}
      ignoredType={ClearTrigger}
    >
      <FieldValueContext value={standalone.value}>
        <RootStateContext value={state}>
          <RecipeRoot
            {...visual}
            ref={standalone.ref}
            className={className}
            size={size}
            data-invalid={state.invalid ? '' : undefined}
            data-disabled={state.disabled ? '' : undefined}
            data-readonly={state.readOnly ? '' : undefined}
            data-required={state.required ? '' : undefined}
            onInput={standalone.value.sync}
            onChange={standalone.value.sync}
          >
            {parts.start}
            <Control {...editorProps} />
            {parts.middle}
            {parts.end}
            {parts.clear}
          </RecipeRoot>
        </RootStateContext>
      </FieldValueContext>
    </InputAddonProvider>
  );
}

function AddonStart(props: InputAddonProps) {
  const addon = useInputAddonProps('start', props);
  return addon && <RecipeAddon {...addon} data-sambl-addon="start" />;
}

function AddonEnd(props: InputAddonProps) {
  const addon = useInputAddonProps('end', props);
  return addon && <RecipeAddon {...addon} data-sambl-addon="end" />;
}

function TextareaEditor({ type: _type, ...props }: SamblElementProps<'input'>) {
  const update = useContext(AutoResizeContext);
  const textareaProps = props as unknown as SamblElementProps<'textarea'>;
  return (
    <RecipeControl
      {...textareaProps}
      onInput={(event) => {
        textareaProps.onInput?.(event);
        update();
      }}
    />
  );
}

function assignRef(ref: Ref<HTMLTextAreaElement> | undefined, node: HTMLTextAreaElement | null) {
  if (typeof ref === 'function') ref(node);
  else if (ref) ref.current = node;
}

function measureHeight(node: HTMLTextAreaElement, rows: number, maxRows?: number) {
  const computed = getComputedStyle(node);
  const numeric = (value: string) => Number.parseFloat(value) || 0;
  const lineHeight = numeric(computed.lineHeight);
  const line = lineHeight || numeric(computed.fontSize) * 1.2 || 20;
  const border = numeric(computed.borderTopWidth) + numeric(computed.borderBottomWidth);
  const inset = numeric(computed.paddingTop) + numeric(computed.paddingBottom) + border;
  const minimum = rows * line + inset;
  const maximum = maxRows === undefined ? Number.POSITIVE_INFINITY : maxRows * line + inset;
  node.style.height = '0px';
  const content = node.scrollHeight + border;
  node.style.height = `${Math.max(minimum, Math.min(content, maximum))}px`;
  node.style.overflowY = content > maximum ? 'auto' : 'hidden';
}

function Control({ rows = 1, autoResize, maxRows, onInput, ref, ...props }: TextareaRootProps) {
  const root = useContext(RootStateContext);
  const affix = useInputAddonContext();
  const field = useControlProps(
    {
      ...props,
      disabled: props.disabled ?? root.disabled,
      readOnly: props.readOnly ?? root.readOnly,
      required: props.required ?? root.required,
      invalid: props['aria-invalid'] === undefined ? root.invalid : undefined,
    },
    'textarea',
  );
  const node = useRef<HTMLTextAreaElement>(null);
  const previousAuto = useRef(false);
  const enabled = Boolean(autoResize || maxRows !== undefined);
  const minimumRows = Math.max(1, rows);
  const maximumRows = maxRows === undefined ? undefined : Math.max(minimumRows, maxRows);
  const update = useCallback(() => {
    if (enabled && node.current) measureHeight(node.current, minimumRows, maximumRows);
  }, [enabled, minimumRows, maximumRows]);
  const setRef = useCallback(
    (element: HTMLTextAreaElement | null) => {
      node.current = element;
      assignRef(ref, element);
    },
    [ref],
  );

  useLayoutEffect(() => {
    if (enabled) update();
    else if (previousAuto.current && node.current) {
      const height = props.style?.height;
      node.current.style.height = typeof height === 'number' ? `${height}px` : String(height ?? '');
      node.current.style.overflowY = props.style?.overflowY ?? '';
    }
    previousAuto.current = enabled;
  });
  useEffect(() => {
    const element = node.current;
    if (!element || !enabled) return;
    let width = element.clientWidth;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => {
            if (element.clientWidth === width) return;
            width = element.clientWidth;
            schedule();
          });
    observer?.observe(element);
    const form = element.form;
    const reset = () => schedule();
    form?.addEventListener('reset', reset);
    return () => {
      observer?.disconnect();
      form?.removeEventListener('reset', reset);
      cancelAnimationFrame(frame);
    };
  }, [enabled, update]);

  const maskProps = {
    ...field,
    onInput,
    ref: setRef,
    rows,
    style: { ...props.style, ...(enabled ? { resize: 'none' } : {}) },
  } as unknown as Omit<MaskControlProps, 'editor' | 'start' | 'end'>;
  return (
    <AutoResizeContext value={update}>
      <MaskControl
        editor={TextareaEditor}
        start={AddonStart}
        end={AddonEnd}
        {...maskProps}
        symbolPlacement={resolveSymbolPlacement(props, affix?.slots)}
        onSymbolChange={affix?.setAffix}
        existingSymbolSlots={affix?.slots}
      />
    </AutoResizeContext>
  );
}

export const Textarea = { Root, AddonStart, AddonEnd, ClearTrigger };
