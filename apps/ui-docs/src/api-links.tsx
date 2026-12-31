import type {
  UiCodeComponentReference,
  UiCodeReferenceSnapshot,
} from '@sambl/token-contract/ui-code';
import { Link } from '@sambl/ui';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { componentPath, guides } from './doc-routes';
import { corePage, type Destination } from './document-index';

export type Prop = {
  name: string;
  type: string;
  required: boolean;
  origin: 'Sambl' | 'Ark UI';
  description: string;
  default?: string;
  options?: Prop[];
  controlled?: boolean;
};
function componentProps(model: Model, component: UiCodeComponentReference): Model {
  return Object.fromEntries(
    Object.entries(model).map(([part, props]) => {
      const specific = component.partProps?.[part];
      const own = props.filter((prop) => {
        if (prop.origin !== 'Sambl' || prop.required) return true;
        if (specific?.[prop.name] || (part === 'Root' && component.publicProps?.[prop.name]))
          return true;
        return !['as', 'asChild', 'preset'].includes(prop.name);
      });
      return [part, own];
    }),
  );
}
type Model = Record<string, Prop[]>;
const files = import.meta.glob<Model>('./generated/api/*.json', { import: 'default' });

export const ApiModel = createContext<Model | undefined>(undefined);
export async function readApiModel(owner?: string) {
  if (!owner) return;
  const read = files[`./generated/api/${owner}.json`];
  if (import.meta.env.SSR && !read) throw new Error(`Missing API declarations for ${owner}`);
  return read?.();
}

function partPath(owner: string, part: string, direct: boolean) {
  return direct && part === 'Root' ? owner : `${owner}.${part}`;
}

function indexApi(owner: string, direct: boolean, model?: Model) {
  const targets = new Map<string, string>();
  const short = new Map<string, string | null>();
  const index = (key: string, id: string) => {
    short.set(key, short.has(key) ? null : id);
  };
  for (const [part, props] of Object.entries(model ?? {})) {
    const path = partPath(owner, part, direct);
    targets.set(path, path);
    targets.set(part, path);
    if (part.includes('.')) index(part.slice(part.lastIndexOf('.') + 1), path);
    for (const prop of props) {
      const names = [prop.name, ...(prop.options ?? []).map((o) => `${prop.name}.${o.name}`)];
      for (const name of names) {
        const id = `${path}.${name}`;
        targets.set(id, id);
        targets.set(`${part}.${name}`, id);
        if (part === 'Root') targets.set(name, id);
        else index(name, id);
      }
    }
  }
  for (const [key, value] of short) if (value && !targets.has(key)) targets.set(key, value);
  return { owner, direct, model, targets };
}

type Visit = (target: Destination, id: string) => void;
type Related = { target: Destination; path: string; id: string };
const Navigation = createContext<{ links: Map<string, Related>; visit: Visit } | undefined>(
  undefined,
);

function relatedLinks(reference: UiCodeReferenceSnapshot, owner: string) {
  const links = new Map<string, Related>();
  for (const target of reference.components) {
    const api = reference.publicApi?.components[target.name];
    if (!api || api.exportName === owner || links.has(api.exportName)) continue;
    links.set(api.exportName, { target, path: componentPath(target), id: 'anatomy' });
    for (const part of api.parts) {
      const id = `${api.exportName}.${part}`;
      links.set(id, { target, path: componentPath(target), id });
    }
  }
  for (const key of [
    'Core',
    'preset',
    'backgroundColor',
    'flexDirection',
    'flexWrap',
    'gap',
    'alignItems',
  ]) {
    links.set(key, { target: corePage, path: guides[2].path, id: 'styles' });
  }
  for (const key of ['as', 'asChild'])
    links.set(key, { target: corePage, path: guides[2].path, id: 'elements' });
  return links;
}

function RelatedLink({ link, visit, text }: { link: Related; visit: Visit; text: string }) {
  const { target, id } = link;
  return (
    <Link
      className="ui-related-link"
      href={`${link.path}#${id}`}
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        visit(target, id);
      }}
    >
      {text}
    </Link>
  );
}

const Api = createContext(indexApi('', false));
export const useApi = () => useContext(Api);

export function revealApiTarget(id: string) {
  // pushState and a fragment loaded before its declaration do not update CSS :target.
  document.querySelector('[data-api-target]')?.removeAttribute('data-api-target');
  // Older permalinks to shared Core options still reveal the corresponding part.
  const target =
    document.getElementById(id) ??
    (/\.(as|asChild|preset)$/.test(id)
      ? document.getElementById(id.slice(0, id.lastIndexOf('.')))
      : null);
  if (!target?.closest('.ui-api-tables')) return false;
  target.setAttribute('data-api-target', '');
  for (
    let detail = target.closest('details');
    detail;
    detail = detail.parentElement?.closest('details') ?? null
  )
    detail.open = true;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
  return true;
}

export function ApiProvider({
  owner,
  direct,
  reference,
  component,
  visit,
  children,
}: {
  owner: string;
  direct: boolean;
  reference: UiCodeReferenceSnapshot;
  component: UiCodeComponentReference;
  visit: Visit;
  children: ReactNode;
}) {
  const model = useContext(ApiModel);
  const links = useMemo(() => relatedLinks(reference, owner), [reference, owner]);
  const api = useMemo(
    () => indexApi(owner, direct, model && componentProps(model, component)),
    [owner, direct, model, component],
  );
  return (
    <Api.Provider value={api}>
      {!model && <p role="alert">Could not load API declarations for {owner}.</p>}
      <Navigation.Provider value={{ links, visit }}>{children}</Navigation.Provider>
    </Api.Provider>
  );
}

export function ApiLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link
      className="ui-api-link"
      href={`#${id}`}
      onClick={(event) => {
        if (
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          location.hash === `#${id}`
        )
          revealApiTarget(id);
      }}
    >
      {children}
    </Link>
  );
}

// Keep prose intact. Only names that resolve to an actual declaration become links.
export function ApiText({
  children,
  part,
  current,
}: {
  children: string;
  part?: string;
  current?: string;
}) {
  const { targets } = useApi();
  const navigation = useContext(Navigation);
  const nodes: ReactNode[] = [];
  const linked = new Set<string>();
  let offset = 0;
  for (const match of children.matchAll(/[a-zA-Z][\w-]*(?:\.[a-zA-Z][\w-]*)*/g)) {
    const word = match[0];
    const before = children.slice(0, match.index);
    if (['as', 'form', 'name', 'label'].includes(word) && !/(Use|Set|Pass) $/.test(before))
      continue;
    const id = (part && targets.get(`${part}.${word}`)) || targets.get(word);
    // Nested options belong to the same row. Linking back to it traps the reader there.
    if (id && (id === current || current?.startsWith(`${id}.`) || linked.has(id))) continue;
    if (id) {
      linked.add(id);
      nodes.push(
        children.slice(offset, match.index),
        <ApiLink id={id} key={match.index}>
          {word}
        </ApiLink>,
      );
    } else {
      const link = navigation?.links.get(word);
      if (!navigation || !link || (current && word !== 'Core') || linked.has(word)) continue;
      linked.add(word);
      nodes.push(
        children.slice(offset, match.index),
        <RelatedLink link={link} visit={navigation.visit} key={match.index} text={word} />,
      );
    }
    offset = match.index + word.length;
  }
  return (
    <>
      {nodes}
      {children.slice(offset)}
    </>
  );
}
export { partPath };
