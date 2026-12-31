import type { UiCodeComponentReference } from '@sambl/token-contract/ui-code';
import { Typography } from '@sambl/ui';
import { description } from './api-descriptions';
import { ApiLink, ApiText, type Prop, partPath, useApi } from './api-links';
import { ApiName } from './api-name';

function AxisValues({ values }: { values: readonly string[] }) {
  const items = (
    <span className="ui-axis-values">
      {values.map((value) => (
        <code key={value}>{value}</code>
      ))}
    </span>
  );
  return values.length > 10 ? (
    <details>
      <summary>{values.length} contract values</summary>
      {items}
    </details>
  ) : (
    items
  );
}
function Rows({
  rows,
  part,
  axes = {},
  defaults = {},
}: {
  rows: Prop[];
  part: string;
  axes?: Record<string, readonly string[]>;
  defaults?: Record<string, string>;
}) {
  return (
    <table className="ui-props" aria-label={`${part} properties`}>
      <thead>
        <tr>
          <th scope="col">Property</th>
          <th scope="col">Type</th>
          <th scope="col">Default</th>
          <th scope="col">Usage</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.name} tabIndex={-1} id={`${part}.${p.name}`}>
            <th scope="row">
              <ApiName id={`${part}.${p.name}`}>{p.name}</ApiName>
              <small>
                <span className="ui-origin" data-source={p.origin}>
                  {p.origin}
                </span>
                <span className={p.required ? 'ui-required' : undefined}>
                  {p.required ? 'Required' : 'Optional'}
                </span>
              </small>
            </th>
            <td data-label="Type">
              <code>
                {Array.from(p.type.matchAll(/[^<,(|]*[<,(|]|[^<,(|]+$/g), (piece) => (
                  <span key={piece.index}>
                    {piece[0]}
                    <wbr />
                  </span>
                ))}
              </code>
              {axes[p.name]?.length ? <AxisValues values={axes[p.name]} /> : null}
            </td>
            <td data-label="Default">
              {defaults[p.name] !== undefined ? (
                <code>{defaults[p.name]}</code>
              ) : p.default !== undefined ? (
                <code>{p.default}</code>
              ) : (
                '—'
              )}
            </td>
            <td data-label="Usage">
              {p.controlled && <strong className="ui-state-label">Controlled</strong>}
              <ApiText part={part} current={`${part}.${p.name}`}>
                {description(p)}
              </ApiText>
              {p.options && (
                <details>
                  <summary>
                    {p.options.length} {p.name.startsWith('on') ? 'event fields' : 'options'}
                  </summary>
                  <dl>
                    {p.options.map((o) => (
                      <div key={o.name} tabIndex={-1} id={[part, p.name, o.name].join('.')}>
                        <dt>
                          <ApiName id={[part, p.name, o.name].join('.')}>{o.name}</ApiName>
                          <code>
                            {o.required ? '' : '?'}: {o.type}
                          </code>
                        </dt>
                        <dd>
                          {o.default !== undefined && <strong>Default {o.default}. </strong>}
                          <ApiText part={part} current={[part, p.name, o.name].join('.')}>
                            {description(o)}
                          </ApiText>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function ApiEvents() {
  const { owner, direct, model } = useApi();
  if (!model) return null;
  const events = Object.entries(model).flatMap(([part, props]) =>
    props
      .filter((p) => /^on[A-Z]/.test(p.name))
      .map((p) => ({
        id: `${partPath(owner, part, direct)}.${p.name}`,
        type: p.type,
      })),
  );
  if (!events.length) return null;
  return (
    <details className="ui-event-index">
      <summary>Event signatures ({events.length})</summary>
      <dl>
        {events.map((event) => (
          <div key={event.id}>
            <dt>
              <ApiLink id={event.id}>{event.id}</ApiLink>
            </dt>
            <dd>
              <code>{event.type}</code>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
const sectionName: Record<string, string> = {
  createToaster: 'createToaster(options)',
  toaster: 'Toaster store',
  toast: 'toaster.create(options)',
};
function propRank(prop: Prop) {
  if (prop.required) return 0;
  if (prop.origin === 'Sambl') return 1;
  return /^on[A-Z]/.test(prop.name) ? 3 : 2;
}

function partRows(component: UiCodeComponentReference, part: string, props: Prop[]) {
  const axes: Record<string, readonly string[]> =
    part === 'Root'
      ? {
          ...component.dimensionValues,
          size: component.sizes,
          ...(component.publicProps?.preset ? { preset: component.publicProps.preset.values } : {}),
        }
      : Object.fromEntries(
          Object.entries(component.partProps?.[part] ?? {})
            .filter(([, p]) => !p.type)
            .map(([k, v]) => [k, v.values]),
        );
  const rows = [...props];
  if (part === 'Root') {
    for (const [name, values] of Object.entries(axes)) {
      if (!values.length || rows.some((prop) => prop.name === name)) continue;
      rows.push({
        name,
        type: values.map((value) => JSON.stringify(value)).join(' | '),
        description: 'Project recipe axis. Use the generated recipe types from this export.',
        required: false,
        origin: 'Sambl',
      });
    }
  }
  return { axes, rows: rows.sort((a, b) => propRank(a) - propRank(b)) };
}

export function ApiTables({
  component,
  defaults,
}: {
  component: UiCodeComponentReference;
  defaults: Record<string, string>;
}) {
  const { owner, direct, model } = useApi();
  if (!model) return null;
  const parts = Object.entries(model).map(([part, props]) => ({
    part,
    id: partPath(owner, part, direct),
    // The store section shares its prefix with the provider's toaster prop.
    headingId: part === 'toaster' ? `${owner}.store` : partPath(owner, part, direct),
    ...partRows(component, part, props),
  }));
  const plain = parts.filter(({ rows }) => rows.length === 0);
  return (
    <div className="ui-api-tables">
      <p>
        Sambl defines the kit’s props. Ark UI provides inherited behavior. Standard HTML and React
        attributes are omitted. A dash means no declared default.
        {owner === 'NotificationProvider' && (
          <ApiText>
            {
              ' Create a store with createToaster and pass it to NotificationProvider through the toaster prop. Call toaster.create to show a notification and toaster.dismiss to close it.'
            }
          </ApiText>
        )}
      </p>
      {parts
        .filter(({ rows }) => rows.length > 0)
        .map(({ part, id, headingId, axes, rows }) => (
          <section key={part} className="ui-api-part">
            <Typography as="h3" id={headingId} tabIndex={-1} preset="semantic.ui-header-s.accent">
              <ApiName id={headingId}>{sectionName[part] ?? id}</ApiName>
            </Typography>
            <Rows
              part={id}
              rows={rows}
              axes={axes}
              defaults={part === 'Root' ? defaults : undefined}
            />
          </section>
        ))}
      {plain.length > 0 && (
        <section className="ui-api-part ui-plain-parts">
          <Typography as="h3" preset="text.250.accent">
            {direct ? 'Element' : 'Parts without additional props'}
          </Typography>
          <ul>
            {plain.map(({ id }) => (
              <li key={id} id={id} tabIndex={-1}>
                <ApiName id={id}>{id}</ApiName>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
