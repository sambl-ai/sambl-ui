import { createContext, type ReactNode, useContext } from 'react';
import { recipe as inputRecipe } from '../../generated/recipes/input';
import { recipe as loaderRecipe } from '../../generated/recipes/loader';
import { ClearTrigger } from '../../system/field-clear-trigger';
import { ControlOverrides, useControlProps, useControlStates } from '../../system/field-control';
import { FieldValueContext } from '../../system/field-value-context';
import {
  AddonEnd,
  AddonStart,
  InputAddonProvider,
  resolveSymbolPlacement,
  splitInputChildren,
  useInputAddonContext,
  useInputRootProps,
} from '../../system/input-addon';
import { MaskControl } from '../../system/input-mask';
import { useStandaloneFieldValue } from '../../system/internal/use-standalone-field-value';
import { InputSizeContext } from '../../system/recipe-context';
import { createPart, createRoot, useRecipePreferences } from '../../system/recipe-parts';
import { Loader } from '../loader';
import type { InputRootProps } from './input.types';

const RecipeControl = createPart('input', 'value', 'input');
const RecipeRoot = createRoot('input', 'div', 'root', inputRecipe);
const InvalidContext = createContext<boolean | undefined>(undefined);

function InputLoader() {
  const appearance = useRecipePreferences(
    'loader',
    { variant: 'tone', tone: 'brand-extra' },
    loaderRecipe,
  );
  return (
    <Loader.Root {...appearance}>
      <Loader.Track>
        <Loader.Indicator />
      </Loader.Track>
    </Loader.Root>
  );
}

function Root({
  invalid,
  loading,
  loadingIndicator,
  children,
  className,
  size,
  ref,
  ...props
}: InputRootProps) {
  const contextSize = useContext(InputSizeContext);
  const inherited = (useContext(ControlOverrides).size ?? contextSize) as InputRootProps['size'];
  const state = useControlStates({
    invalid,
    disabled: props.disabled,
    readOnly: props.readOnly,
    required: props.required,
    'aria-invalid': props['aria-invalid'],
  });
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
        <InvalidContext value={state.invalid}>
          <RecipeRoot
            {...visual}
            ref={standalone.ref}
            className={className}
            size={size ?? inherited}
            data-invalid={state.invalid ? '' : undefined}
            data-disabled={state.disabled ? '' : undefined}
            data-readonly={state.readOnly ? '' : undefined}
            data-required={state.required ? '' : undefined}
            aria-busy={loading || undefined}
            onInput={standalone.value.sync}
            onChange={standalone.value.sync}
          >
            {inputContent(parts, <Control {...editorProps} />, loading, loadingIndicator)}
          </RecipeRoot>
        </InvalidContext>
      </FieldValueContext>
    </InputAddonProvider>
  );
}

function inputContent(
  parts: ReturnType<typeof splitInputChildren>,
  editor: ReactNode,
  loading: InputRootProps['loading'],
  loadingIndicator: ReactNode,
) {
  return (
    <>
      {parts.start}
      {editor}
      {parts.middle}
      {parts.end}
      {loading && (
        <span aria-hidden="true" data-sambl-input-loader="">
          {loadingIndicator ?? <InputLoader />}
        </span>
      )}
      {parts.clear}
    </>
  );
}

function Control({ type = 'text', ...props }: Omit<InputRootProps, 'size'>) {
  const invalid = useContext(InvalidContext);
  const affix = useInputAddonContext();
  const field = useControlProps({
    ...props,
    invalid: props['aria-invalid'] === undefined ? invalid : undefined,
  });
  return (
    <MaskControl
      editor={RecipeControl}
      start={AddonStart}
      end={AddonEnd}
      {...props}
      {...field}
      type={type}
      symbolPlacement={resolveSymbolPlacement(props, affix?.slots)}
      onSymbolChange={affix?.setAffix}
      existingSymbolSlots={affix?.slots}
    />
  );
}

export const Input = {
  Root,
  AddonStart,
  AddonEnd,
  ClearTrigger,
};
