import {
  matchUiCodeParts,
  type UiCodeApiManifest,
  type UiCodeComponentReference,
} from '@sambl/token-contract/ui-code';
import { anatomyNotes, loadingNote, summaryFor } from './component-summary';
import { coreSections, coreText } from './core-guide';
import { type Destination, guides, overviewPage, sectionPage, startPage } from './doc-routes';
import { eventAccessibilityGuidance } from './event-accessibility-guidance';
import propIndex from './generated/prop-index.json';
import { gettingStartedSections, gettingStartedText } from './getting-started-guide';
import { iconText } from './icon-guide';
import { installationSections, installationText } from './installation-guide';
import { overviewSections, overviewText } from './overview-guide';
import { categoryFor, groupReferences } from './reference-categories';
import { sectionTitle, titleCase } from './reference-format';

export type { Destination };
export const corePage: Destination = guides[2].target;
export const pageLinks = [
  ['usage', 'Playground'],
  ['anatomy', 'Anatomy'],
  ['api', 'API & axes'],
  ['styles', 'Variants & states'],
  ['accessibility', 'Events & accessibility'],
] as const;

function entries(component: UiCodeComponentReference, api?: UiCodeApiManifest) {
  const family = api?.components[component.name];
  const owner = family?.exportName ?? titleCase(component.name);
  const parts = family?.parts ?? [];
  const compose = parts.map((part) => `${owner}.${part}`).join(', ');
  const definitions = Object.entries(component.partProps ?? {}).flatMap(([part, props]) =>
    Object.keys(props).map((key) => `${part}.${key}`),
  );
  const configured = (propIndex as Record<string, { properties: string[]; shared: string[] }>)[
    owner
  ];
  const properties = [...(configured?.properties ?? [])];
  const shared: string[] = [];
  for (const path of configured?.shared ?? []) {
    const prop = path.split('.').at(-1) ?? '';
    const rootProp = (!parts.length || path.startsWith('Root.')) && component.publicProps?.[prop];
    if (definitions.includes(path) || rootProp) properties.push(path);
    else shared.push(path);
  }
  const texts = [
    summaryFor(family) ?? 'Explore this component in the playground.',
    [compose, anatomyNotes[component.name]].join(' '),
    [
      ...component.dimensions,
      ...Object.values(component.dimensionValues).flat(),
      ...Object.keys(component.publicProps ?? {}),
      ...definitions,
      ...properties,
      ...(component.sizes.length ? ['Sizes'] : []),
      ...component.sizes,
    ].join(' '),
    [
      ...component.themes,
      ...component.dimensions,
      ...Object.values(component.dimensionValues).flat(),
      ...Object.keys(component.stateGroups),
      ...Object.values(component.stateGroups).flat(),
      component.publicProps?.loading ? loadingNote(component.name) : '',
    ].join(' '),
    eventAccessibilityGuidance(family)
      .map((g) => `${g.topic} ${g.instruction}`)
      .join(' '),
  ];
  const target = { name: component.name, section: component.section };
  const rows = pageLinks.map(([anchor, title], index) => ({
    owner,
    target,
    anchor,
    title: index === 0 ? owner : title,
    keywords:
      index === 0
        ? [
            component.name,
            categoryFor(component).name,
            sectionTitle[component.section],
            title,
          ].join(' ')
        : '',
    properties,
    shared,
    body: texts[index],
    parts,
  }));
  return ['icon', 'rich-icon'].includes(component.name)
    ? [
        ...rows,
        {
          owner,
          target,
          anchor: 'icons',
          title: 'Icon packs',
          keywords: 'plus.svg',
          properties,
          shared,
          body: iconText,
          parts,
        },
      ]
    : rows;
}

const chapters = [
  { sections: overviewSections, text: overviewText, keywords: 'Sambl UI overview design system' },
  {
    sections: installationSections,
    text: installationText,
    keywords: 'install npm provider setup vite next.js',
  },
  {
    sections: gettingStartedSections,
    text: gettingStartedText,
    keywords: 'getting started create app starter kit template turborepo next.js tanstack',
  },
  { sections: coreSections, text: coreText, keywords: 'Core' },
];
const chapterPages = [overviewPage, ...guides];
export function documentIndex(components: UiCodeComponentReference[], api?: UiCodeApiManifest) {
  const props = {
    properties: [] as string[],
    shared: [] as string[],
    parts: [] as readonly string[],
  };
  return [
    ...chapters.flatMap(({ sections, text, keywords }, index) =>
      sections.map(([anchor, title], i) => ({
        ...props,
        owner: chapterPages[index].label,
        target: chapterPages[index].target,
        anchor,
        title,
        keywords,
        body: text[i],
      })),
    ),
    ...[startPage, ...groupReferences(components).map(sectionPage)].map(({ label, target }) => ({
      ...props,
      owner: label,
      target,
      anchor: '',
      title: label,
      keywords: 'category',
      body: `Browse ${label}`,
    })),
    ...components.flatMap((item) => entries(item, api)),
  ];
}

function snippet(text: string, key: string) {
  if (text.length <= 135) return text;
  const at = Math.max(0, text.toLowerCase().indexOf(key));
  const start = at > 42 ? text.lastIndexOf(' ', at - 32) + 1 : 0;
  const end = Math.max(start + 117, at + key.length);
  const stop = text.indexOf(' ', end);
  return (
    (start ? '… ' : '') +
    text.slice(start, stop < 0 ? text.length : stop).trim() +
    (stop < 0 ? '' : ' …')
  );
}
export function searchIndex(index: ReturnType<typeof documentIndex>, query: string) {
  const key = query.trim().toLowerCase();
  if (!key) return [];
  const common =
    key.includes('.') &&
    index.find(
      (row) =>
        row.anchor === 'api' &&
        row.shared.some((path) => `${row.owner}.${path}`.toLowerCase() === key),
    );
  if (common) {
    const anchor = key.endsWith('.preset') ? 'styles' : 'elements';
    const section = index.find((row) => row.owner === 'Core' && row.anchor === anchor);
    if (section) return [{ ...section, excerpt: query.trim(), score: 0 }];
  }
  const owner = key.includes('.')
    ? index.find(
        (row) => row.anchor === 'anatomy' && matchUiCodeParts(row.owner, row.parts, key).length,
      )?.owner
    : undefined;
  const results = index.flatMap((row) => {
    if (owner && row.owner !== owner) return [];
    const qualified = row.anchor === 'anatomy' ? matchUiCodeParts(row.owner, row.parts, key) : [];
    const exactApi =
      row.anchor === 'api' && key.startsWith(`${row.owner.toLowerCase()}.`)
        ? row.properties.find((path) => `${row.owner}.${path}`.toLowerCase() === key)
        : undefined;
    if (exactApi)
      return [
        {
          ...row,
          title: exactApi,
          anchor: `${row.owner}.${exactApi}`,
          excerpt: `${row.owner}.${exactApi}`,
          score: 0,
        },
      ];
    const matches = row.body.toLowerCase().indexOf(key);
    const heading = row.title.toLowerCase();
    const exact = heading === key || (row.target.name === key && row.anchor === 'usage');
    const score = [
      exact,
      qualified.length > 0,
      heading.startsWith(key),
      heading.includes(key),
      matches >= 0 || row.keywords.toLowerCase().includes(key),
      true,
    ].indexOf(true);
    if (score === 5) return [];
    const text = qualified.length
      ? qualified.map((part) => `${row.owner}.${part}`).join(', ')
      : row.body;
    const excerpt = snippet(text, key);
    return [{ ...row, excerpt, score }];
  });
  const groups = new Map<string, typeof results>();
  for (const result of results.sort((a, b) => a.score - b.score)) {
    const group = groups.get(result.owner);
    if (group) group.push(result);
    else groups.set(result.owner, [result]);
  }
  return [...groups.values()].flat();
}
