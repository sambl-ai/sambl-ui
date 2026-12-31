import type { ChangeEvent } from 'react';
import { useCallback, useContext } from 'react';
import { recipe as inlineInputRecipe } from '../../generated/recipes/inline-input';
import type { SamblElementProps } from '../../system';
import { createSamblElement } from '../../system';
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
import { createPart, createRoot } from '../../system/recipe-parts';
import type { InlineInputRootProps } from './inline-input.types';
import { useInlineSizing } from './internal/use-inline-sizing';

const RecipeRoot = createRoot('inline-input', 'span', 'root', inlineInputRecipe);
const RecipeControl = createPart('inline-input', 'root', 'textarea');
const Affix = createSamblElement('span');

function Root({ children, className, size: ownSize, ref, ...props }: InlineInputRootProps) {
  const state = useControlStates(props);
  const parent = useContext(ControlOverrides);
  const size = ownSize ?? (parent.size as typeof ownSize);
  const baseSize = typeof size === 'string' ? size : size?.base;
  const standalone = useStandaloneFieldValue();
  const { visual, editor } = useInputRootProps(props);
  const editorProps = { ...editor, ref } as InlineInputRootProps;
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
        <RecipeRoot
          {...visual}
          ref={standalone.ref}
          className={className}
          size={size}
          data-sambl-inline-field=""
          data-sambl-inline-size={baseSize ?? '900'}
          data-disabled={state.disabled ? '' : undefined}
          data-invalid={state.invalid ? '' : undefined}
          data-readonly={state.readOnly ? '' : undefined}
          onInput={standalone.value.sync}
          onChange={standalone.value.sync}
        >
          {parts.start}
          <Control {...editorProps} />
          {parts.middle}
          {parts.end}
          {parts.clear}
        </RecipeRoot>
      </FieldValueContext>
    </InputAddonProvider>
  );
}

function AddonStart(props: InputAddonProps) {
  const addon = useInputAddonProps('start', props);
  return addon && <Affix {...addon} data-sambl-inline-prefix="" />;
}

function AddonEnd(props: InputAddonProps) {
  const addon = useInputAddonProps('end', props);
  return addon && <Affix {...addon} data-sambl-inline-postfix="" />;
}

function InlineEditor({ ref, onChange, onInput, type, ...props }: SamblElementProps<'input'>) {
  const { attach, measure } = useInlineSizing();
  const textareaProps = props as unknown as SamblElementProps<'textarea'>;
  const setRef = useCallback(
    (node: HTMLInputElement | HTMLTextAreaElement | null) => {
      if (!node) return;
      const detach = attach(node);
      const cleanup =
        typeof ref === 'function' ? ref(node as HTMLInputElement & HTMLTextAreaElement) : undefined;
      if (ref && typeof ref !== 'function')
        ref.current = node as HTMLInputElement & HTMLTextAreaElement;
      return () => {
        detach?.();
        if (typeof cleanup === 'function') cleanup();
        else if (typeof ref === 'function') ref(null);
        else if (ref) ref.current = null;
      };
    },
    [attach, ref],
  );
  if (props.as === 'input') {
    return (
      <RecipeControl
        {...props}
        as="input"
        type={type}
        data-sambl-inline-control=""
        ref={setRef}
        onChange={(event) => {
          onChange?.(event);
          measure();
        }}
        onInput={(event) => {
          onInput?.(event);
          measure();
        }}
      />
    );
  }
  return (
    <RecipeControl
      {...textareaProps}
      data-sambl-inline-control=""
      rows={textareaProps.rows ?? 1}
      ref={setRef}
      onChange={(event) => {
        onChange?.(event as unknown as ChangeEvent<HTMLInputElement>);
        measure();
      }}
      onInput={(event) => {
        onInput?.(event as unknown as Parameters<NonNullable<typeof onInput>>[0]);
        measure();
      }}
    />
  );
}

function Control(props: InlineInputRootProps) {
  const affix = useInputAddonContext();
  const placement = resolveSymbolPlacement(props, affix?.slots);
  const field = useControlProps(props, props.as === 'input' ? 'input' : 'textarea');
  const maskProps = { ...props, ...field } as unknown as Omit<
    MaskControlProps,
    'editor' | 'start' | 'end'
  >;
  return (
    <MaskControl
      editor={InlineEditor}
      start={AddonStart}
      end={AddonEnd}
      {...maskProps}
      symbolPlacement={placement}
      onSymbolChange={affix?.setAffix}
      existingSymbolSlots={affix?.slots}
    />
  );
}
/** A one-row, wrapping native textarea by default. */
export const InlineInput = {
  Root,
  AddonStart,
  AddonEnd,
  ClearTrigger,
};
