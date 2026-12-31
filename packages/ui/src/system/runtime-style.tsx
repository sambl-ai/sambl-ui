import { createContext, useContext, useInsertionEffect, useSyncExternalStore } from 'react';

export interface RuntimeStyleProps {
  id: string;
  css: string;
  precedence: string;
  nonce?: string;
  'data-sambl-config'?: string;
  'data-sambl-reset'?: string;
}

type StyleEntry = { element: HTMLStyleElement; consumers: number };
const registries = new WeakMap<Document, Map<string, StyleEntry>>();
export type ServerStylePlacement = 'inline' | 'external';
export const ServerStylePlacementContext = createContext<ServerStylePlacement>('inline');
const precedences = ['sambl-reset', 'sambl-config', 'sambl-recipes', 'sambl-overrides'];
const order = (precedence: string): number => {
  const index = precedences.indexOf(precedence);
  return index < 0 ? precedences.length : index;
};

function insertStyle(document: Document, element: HTMLStyleElement, precedence: string) {
  const parent = document.head ?? document.documentElement;
  const next = [...parent.querySelectorAll('style[data-sambl-managed]')].find(
    (sibling) => order(sibling.getAttribute('data-precedence') ?? '') > order(precedence),
  );
  parent.insertBefore(element, next ?? null);
}

function retainStyle(document: Document, props: RuntimeStyleProps): () => void {
  const { css, id, nonce, precedence } = props;
  const key = JSON.stringify([
    id,
    css,
    nonce,
    precedence,
    props['data-sambl-config'],
    props['data-sambl-reset'],
  ]);
  let registry = registries.get(document);
  if (!registry) {
    registry = new Map();
    registries.set(document, registry);
  }
  let entry = registry.get(key);
  if (!entry) {
    const element = document.createElement('style');
    element.setAttribute('data-sambl-runtime', id);
    element.setAttribute('data-sambl-managed', '');
    element.setAttribute('data-href', id);
    element.setAttribute('data-precedence', precedence);
    if (nonce !== undefined) element.setAttribute('nonce', nonce);
    for (const attribute of ['data-sambl-config', 'data-sambl-reset'] as const) {
      const value = props[attribute];
      if (value !== undefined) element.setAttribute(attribute, value);
    }
    element.textContent = css;
    entry = { element, consumers: 0 };
    registry.set(key, entry);
  }
  entry.consumers += 1;
  if (!entry.element.isConnected) insertStyle(document, entry.element, precedence);
  const acquired = entry;
  const active = registry;
  return () => {
    acquired.consumers -= 1;
    if (acquired.consumers > 0) return;
    acquired.element.remove();
    active.delete(key);
    if (active.size === 0) registries.delete(document);
  };
}

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Styles are reference-counted by mounted consumers, unlike React's permanent hoisted resources.
 * SSR keeps a nonce-bearing fallback in the markup. Hydration installs the shared head stylesheet
 * before paint, then React removes its own fallback nodes when the client snapshot becomes active.
 */
export function RuntimeStyle(props: RuntimeStyleProps) {
  const {
    css,
    id,
    nonce,
    precedence,
    'data-sambl-config': config,
    'data-sambl-reset': reset,
  } = props;
  const client = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const placement = useContext(ServerStylePlacementContext);
  useInsertionEffect(() => {
    if (!css) return;
    return retainStyle(document, {
      css,
      id,
      nonce,
      precedence,
      'data-sambl-config': config,
      'data-sambl-reset': reset,
    });
  }, [css, id, nonce, precedence, config, reset]);
  if (client || !css || placement === 'external') return null;
  return (
    <style
      data-sambl-runtime={id}
      data-href={id}
      data-sambl-precedence={precedence}
      data-sambl-config={config}
      data-sambl-reset={reset}
      nonce={nonce}
    >
      {css}
    </style>
  );
}
