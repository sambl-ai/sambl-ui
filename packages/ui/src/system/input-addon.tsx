import {
  Children,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useState,
} from 'react';
import { cssProperties } from '../generated/css-properties';
import type { InputMaskOptions } from './input-mask.types';
import { formatIntlNumber, parseLocalizedNumber } from './input-mask.utils';
import { createPart } from './recipe-parts';
import { useSamblSystem } from './sambl-provider';
import type { SamblElementProps } from './style-props.types';

const Addon = createPart('input', 'addon', 'span');

type IntlAddonChildren =
  ReactNode | ((args: { intlUnit: string; symbolPlacement: Side | 'inline' }) => ReactNode);
export type InputAddonProps = Omit<SamblElementProps<'span'>, 'children'> & {
  /** Render content or read the localized unit/currency symbol and resolved symbolPlacement. */
  children?: IntlAddonChildren;
};
type Side = 'start' | 'end';
type Slots = Record<Side, boolean> & { startCallback?: boolean; endCallback?: boolean };
type AffixState = { symbol: string; side: Side | null };
type InspectedControl = InputMaskOptions & {
  value?: string | number;
  defaultValue?: string | number;
};
type Mounted = Record<Side, { id: string; callback: boolean }[]>;
type AffixContextValue = AffixState & {
  slots: Slots;
  deferFallback: boolean;
  mounted: Mounted | null;
  setAffix: (symbol: string, side: Side | null) => void;
  register: (side: Side, id: string, callback: boolean) => () => void;
};
const AffixContext = createContext<AffixContextValue | null>(null);
const emptyMounted: Mounted = { start: [], end: [] };

/** Arrange known root parts while leaving opaque child components in their original order. */
export function splitInputChildren(
  children: ReactNode,
  startType: unknown,
  endType: unknown,
  clearType: unknown,
) {
  const start: ReactNode[] = [];
  const middle: ReactNode[] = [];
  const end: ReactNode[] = [];
  const clear: ReactNode[] = [];
  const visit = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
        visit(child.props.children);
      } else if (isValidElement(child) && child.type === startType) start.push(child);
      else if (isValidElement(child) && child.type === endType) end.push(child);
      else if (isValidElement(child) && child.type === clearType) clear.push(child);
      else if (child !== null && child !== undefined && typeof child !== 'boolean')
        middle.push(child);
    });
  };
  visit(children);
  return { start, middle, end, clear };
}

/** Keep visual style props on the recipe wrapper and native field props on the editor. */
export function useInputRootProps<Props extends object>(props: Props) {
  const system = useSamblSystem();
  const visual: Record<string, unknown> = {};
  const editor = { ...props } as Record<string, unknown>;
  for (const [key, value] of Object.entries(props)) {
    if ((key !== 'mask' && cssProperties.has(key)) || key in (system.conditions ?? {})) {
      visual[key] = value;
      delete editor[key];
    }
  }
  delete editor.asChild;
  return { visual, editor: editor as Props };
}

export function resolveSymbolPlacement(control: InputMaskOptions, slots?: Slots) {
  if (control.symbolPlacement) return control.symbolPlacement;
  if (
    typeof control.mask !== 'object' ||
    (control.mask.style !== 'unit' && control.mask.style !== 'currency')
  )
    return 'inline';
  if (slots?.start && !slots.end) return 'start';
  if (slots?.end && !slots.start) return 'end';
  if (slots?.startCallback && !slots.endCallback) return 'start';
  return 'end';
}

function inspectChildren(
  children: ReactNode,
  controlType: unknown,
  startType: unknown,
  endType: unknown,
  transparentType?: unknown,
  ignoredType?: unknown,
) {
  const slots: Slots = { start: false, end: false };
  let control: InspectedControl | null = null;
  let hasWrapper = false;
  const visit = (nodes: ReactNode) => {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<{ children?: IntlAddonChildren }>(child)) return;
      if (child.type === startType) {
        slots.start = true;
        slots.startCallback ||= typeof child.props.children === 'function';
      } else if (child.type === endType) {
        slots.end = true;
        slots.endCallback ||= typeof child.props.children === 'function';
      } else if (child.type === controlType) control = child.props as InspectedControl;
      else if (
        child.type === Fragment ||
        typeof child.type === 'string' ||
        child.type === transparentType
      ) {
        if (typeof child.props.children !== 'function') visit(child.props.children);
      } else if (child.type !== ignoredType) hasWrapper = true;
    });
  };
  visit(children);
  return { slots, control, hasWrapper };
}

function initialAffix(control: InspectedControl | null, slots: Slots): AffixState {
  const mask = control?.mask;
  if (!mask || typeof mask === 'string') return { symbol: '', side: null };
  const side = resolveSymbolPlacement(control, slots);
  const locale = control.locale ?? 'en-US';
  const source = control.value ?? control.defaultValue ?? 0;
  const numeric =
    typeof source === 'number' ? source : (parseLocalizedNumber(String(source), locale) ?? 0);
  return {
    symbol: formatIntlNumber(numeric, new Intl.NumberFormat(locale, mask), 'end').symbol,
    side: side === 'inline' ? null : side,
  };
}

export function InputAddonProvider({
  children,
  source,
  controlType,
  startType,
  endType,
  transparentType,
  ignoredType,
}: {
  children: ReactNode;
  source: ReactNode;
  controlType: unknown;
  startType: unknown;
  endType: unknown;
  transparentType?: unknown;
  ignoredType?: unknown;
}) {
  const inspected = inspectChildren(
    source,
    controlType,
    startType,
    endType,
    transparentType,
    ignoredType,
  );
  const [affix, setState] = useState(() => initialAffix(inspected.control, inspected.slots));
  const [mounted, setMounted] = useState<Mounted | null>(null);
  const register = useCallback((side: Side, id: string, callback: boolean) => {
    setMounted((previous) => {
      const current = previous ?? emptyMounted;
      return { ...current, [side]: [...current[side], { id, callback }] };
    });
    return () =>
      setMounted(
        (previous) =>
          previous && {
            ...previous,
            [side]: previous[side].filter((slot) => slot.id !== id),
          },
      );
  }, []);
  // A root child component can render its own slot. Let it render the known symbol on
  // the server and add any missing fallback only after wrapped slots register.
  useLayoutEffect(() => {
    if (inspected.hasWrapper) setMounted((previous) => previous ?? emptyMounted);
  }, [inspected.hasWrapper]);
  const slots = mounted
    ? {
        start: mounted.start.length > 0,
        end: mounted.end.length > 0,
        startCallback: mounted.start.some((slot) => slot.callback),
        endCallback: mounted.end.some((slot) => slot.callback),
      }
    : inspected.slots;
  const deferFallback = inspected.hasWrapper && !mounted;
  const setAffix = useCallback((symbol: string, side: Side | null) => {
    setState((previous) =>
      previous.symbol === symbol && previous.side === side ? previous : { symbol, side },
    );
  }, []);
  return (
    <AffixContext value={{ ...affix, slots, mounted, setAffix, register, deferFallback }}>
      {children}
    </AffixContext>
  );
}

export function useInputAddonContext() {
  return useContext(AffixContext);
}

function containsUnit(children: ReactNode, unit: string): boolean {
  if (typeof children === 'string') return children.trim() === unit;
  if (Array.isArray(children)) return children.some((child) => containsUnit(child, unit));
  return (
    isValidElement<{ children?: ReactNode }>(children) &&
    containsUnit(children.props.children, unit)
  );
}

function withUnit(children: ReactNode, unit: string, asChild?: boolean) {
  if (!unit || containsUnit(children, unit)) return children;
  if (asChild && isValidElement<{ children?: ReactNode }>(children))
    return cloneElement(
      children,
      {},
      <>
        {children.props.children}
        {unit}
      </>,
    );
  return (
    <>
      {children}
      {unit}
    </>
  );
}

export function useInputAddonProps(
  side: Side,
  props: InputAddonProps,
): SamblElementProps<'span'> | null {
  const affix = useInputAddonContext();
  const register = affix?.register;
  const id = useId();
  const automatic = 'data-sambl-auto-unit' in props;
  const callback = typeof props.children === 'function';
  useLayoutEffect(
    () => (automatic ? undefined : register?.(side, id, callback)),
    [register, side, id, automatic, callback],
  );
  const { children, ...rest } = props;
  const intlUnit = affix?.symbol ?? '';
  if (automatic && affix?.deferFallback) return null;
  const owner = affix?.mounted?.[side][0];
  const active = affix?.side === side && (!owner || owner.id === id) && !automatic;
  if (typeof children === 'function') {
    const content = children({ intlUnit, symbolPlacement: affix?.side ?? 'inline' });
    return content == null || content === false ? null : { ...rest, children: content };
  }
  return { ...rest, children: withUnit(children, active ? intlUnit : '', props.asChild) };
}

export function AddonStart(props: InputAddonProps) {
  const addon = useInputAddonProps('start', props);
  return addon && <Addon {...addon} data-sambl-addon="start" />;
}

export function AddonEnd(props: InputAddonProps) {
  const addon = useInputAddonProps('end', props);
  return addon && <Addon {...addon} data-sambl-addon="end" />;
}
