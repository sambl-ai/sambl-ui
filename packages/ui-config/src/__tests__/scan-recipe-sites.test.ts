import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createUiUsageIndex, scanUiUsage } from '../internal/scan-usage';
import type { UiRuntimeConfig } from '../types';

const config: UiRuntimeConfig = {
  css: '',
  conditions: {
    md: [{ query: '@media (min-width: 600px)' }],
    lg: [{ query: '@media (min-width: 1000px)' }],
  },
  recipeDefinitions: Object.fromEntries(
    ['button', 'loader', 'chip', 'badge'].map((key) => [
      key,
      {
        css: { className: key, defaults: {}, base: {}, variants: {}, compounds: [] },
        variantKeys: ['size', 'variant', 'intent', 'elevation'],
        variantMap: {},
      },
    ]),
  ),
  styleTokens: {},
  typography: {},
  typographyValues: {},
};

const roots: string[] = [];
async function source(contents: string, file = 'view.tsx') {
  const directory = await mkdtemp(join(tmpdir(), 'sambl-recipe-sites-'));
  roots.push(directory);
  const path = join(directory, file);
  await writeFile(path, contents);
  return path;
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

it('retains per-use axis combinations, import aliases and conditional values', async () => {
  const path = await source(`
    import { Button as CTA, Badge } from '@sambl/ui';
    const a = <CTA.Root size="400" variant="primary" intent="brand" />;
    const b = <CTA.Root size="600" variant="secondary" intent={failed ? 'negative' : 'neutral'} />;
    const c = <Badge elevation="raised" />;
  `);
  const { sites } = await scanUiUsage(path, config);
  expect(sites).toEqual(
    expect.arrayContaining([
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['400'], variant: ['primary'], intent: ['brand'] },
      },
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['600'], variant: ['secondary'], intent: ['negative', 'neutral'] },
      },
      { component: 'Badge', part: '', props: { elevation: ['raised'] } },
    ]),
  );
  expect(sites).toHaveLength(3);
});

it('keeps base and one responsive breakpoint correlated, including grouped props', async () => {
  const path = await source(`
    import { Button } from '@sambl/ui';
    const a = <Button.Root
      size={{ base: '400', md: '600' }}
      variant={{ base: 'primary', md: 'secondary' }}
      intent={{ base: 'brand', md: 'neutral' }}
    />;
    const b = <Button.Root size="400" intent="brand" md={{ intent: 'negative' }} />;
  `);
  const sites = (await scanUiUsage(path, config)).sites ?? [];
  expect(sites).toEqual(
    expect.arrayContaining([
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['400'], variant: ['primary'], intent: ['brand'] },
        responsive: true,
      },
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['600'], variant: ['secondary'], intent: ['neutral'] },
        responsive: true,
      },
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['400'], intent: ['brand'] },
        responsive: true,
      },
      {
        component: 'Button',
        part: 'Root',
        props: { size: ['400'], intent: ['negative'] },
        responsive: true,
      },
    ]),
  );
  expect(sites).toHaveLength(4);
});

it('keeps correlated values for successive project breakpoints', async () => {
  const path = await source(`
    import { Button } from '@sambl/ui';
    const a = <Button.Root
      size={{ base: '400', md: '500', lg: '600' }}
      variant={{ base: 'primary', md: 'secondary', lg: 'tertiary' }}
    />;
  `);
  expect((await scanUiUsage(path, config)).sites).toEqual(
    [
      ['400', 'primary'],
      ['500', 'secondary'],
      ['600', 'tertiary'],
    ].map(([size, variant]) => ({
      component: 'Button',
      part: 'Root',
      props: { size: [size], variant: [variant] },
      responsive: true,
    })),
  );
});

it('combines grouped literal spreads and preserves mixed media units conservatively', async () => {
  const path = await source(`import { Button } from '@sambl/ui';
    const a = <Button.Root size="400" {...{ md: { size: '500' } }} />;
    const b = <Button.Root {...{ lg: { size: '700' }, md: { size: '600' } }} size="300" />;
  `);
  const sites = (
    await scanUiUsage(path, {
      ...config,
      conditions: { ...config.conditions, lg: [{ query: '@media (min-width: 60rem)' }] },
    })
  ).sites;
  expect(sites?.map(({ props }) => props.size)).toEqual(
    expect.arrayContaining([['400'], ['500'], ['300', '700', '600']]),
  );
  expect(sites).toHaveLength(3);
});

it('reads React createElement and JSX runtime factories with their static props', async () => {
  const path = await source(
    `
    import React, { createElement as h } from 'react';
    import { jsx as j } from 'react/jsx-runtime';
    import { Button as CTA } from '@sambl/ui';
    const a = h(CTA.Root, { size: '400', variant: 'primary' });
    const b = React.createElement(CTA.Root, { size: '600', md: { size: '700' } });
    const c = j(CTA.Root, { size: '500', intent: 'brand' });
  `,
    'view.ts',
  );
  expect((await scanUiUsage(path, config)).sites).toEqual(
    expect.arrayContaining([
      { component: 'Button', part: 'Root', props: { size: ['400'], variant: ['primary'] } },
      { component: 'Button', part: 'Root', props: { size: ['600'] }, responsive: true },
      { component: 'Button', part: 'Root', props: { size: ['700'] }, responsive: true },
      { component: 'Button', part: 'Root', props: { size: ['500'], intent: ['brand'] } },
    ]),
  );
});

it('widens unknown values and escaped imports even when a concrete site also exists', async () => {
  const path = await source(`
    import { Button, Chip } from '@sambl/ui';
    const a = <Button.Root size="400" variant="primary" />;
    const b = <Button.Root {...props} intent="brand" />;
    const c = <Button.Root size={computedSize} variant={kind} />;
    const exported = Button.Root;
    const d = <Chip.Root size="200" />;
  `);
  const sites = (await scanUiUsage(path, config)).sites ?? [];
  expect(sites).toContainEqual({ component: 'Button', part: '*', props: {} });
  expect(sites).toContainEqual({
    component: 'Button',
    part: 'Root',
    props: { size: null, variant: null, intent: null, elevation: null },
    responsive: true,
  });
  expect(sites).toContainEqual({
    component: 'Button',
    part: 'Root',
    props: { size: null, variant: null },
    responsive: true,
  });
  expect(sites).toContainEqual({ component: 'Chip', part: 'Root', props: { size: ['200'] } });
});

it('treats reexports and value references as public escape points', async () => {
  const path = await source(`
    export { Button as CTA } from '@sambl/ui';
    import { Chip as Tag, Loader } from '@sambl/ui';
    export const TagRoot = Tag.Root;
    export type LoaderType = typeof Loader.Root;
  `);
  expect((await scanUiUsage(path, config)).sites).toEqual([
    { component: 'Button', part: '*', props: {} },
    { component: 'Chip', part: '*', props: {} },
    { component: 'Loader', part: '*', props: {} },
  ]);
});

it('updates the index for axis changes while ignoring unrelated text changes', async () => {
  const path = await source(
    "import { Button } from '@sambl/ui'; const a = <Button.Root size='400'>A</Button.Root>;",
  );
  const index = await createUiUsageIndex(path, config);
  const initial = index.usage();
  index.update(
    path,
    "import { Button } from '@sambl/ui'; const a = <Button.Root size='400'>B</Button.Root>;",
  );
  expect(index.usage()).toEqual(initial);
  index.update(
    path,
    "import { Button } from '@sambl/ui'; const a = <Button.Root size='500'>B</Button.Root>;",
  );
  expect(index.usage().sites).toContainEqual({
    component: 'Button',
    part: 'Root',
    props: { size: ['500'] },
  });
  index.update(path, undefined);
  expect(index.usage().sites).toBeUndefined();
});

it('resolves namespace JSX, typed factories and static property access', async () => {
  const path = await source(`
    import * as UI from '@sambl/ui';
    import * as React from 'react';
    const a = <UI.SamblProvider><UI.Button.Root size="400"><UI.Button.Label>OK</UI.Button.Label></UI.Button.Root></UI.SamblProvider>;
    const b = React.createElement(UI['Chip'].Root, { intent: 'brand' });
    const c = <UI.Badge elevation="raised" />;
  `);
  const { components, sites } = await scanUiUsage(path, config);
  expect(components).toEqual(['Badge', 'Button', 'Chip']);
  expect(sites).toHaveLength(4);
  expect(sites).toContainEqual({ component: 'Button', part: 'Root', props: { size: ['400'] } });
  expect(sites).toContainEqual({ component: 'Chip', part: 'Root', props: { intent: ['brand'] } });
  expect(sites).toContainEqual({ component: 'Badge', part: '', props: { elevation: ['raised'] } });
});

it.each([
  "const { Button: Save, Chip } = require('@sambl/ui')",
  "const Save = require('@sambl/ui').Button; const Chip = (await import('@sambl/ui')).Chip",
  "const { Button: Save, Chip } = await import('@sambl/ui')",
  "import * as UI from '@sambl/ui'; const {Button: Save, Chip} = UI",
  "const UI = await import('@sambl/ui'); const {Button: Save, Chip} = UI",
])('keeps exact sites across literal UI imports %s', async (syntax) => {
  const path = await source(`${syntax};
    const a = <Save.Root size='400' />;
    const b = <Chip.Root size='200' />;`);
  const { components, sites } = await scanUiUsage(path, config);
  expect(components).toEqual(['Button', 'Chip']);
  expect(sites).toEqual([
    { component: 'Button', part: 'Root', props: { size: ['400'] } },
    { component: 'Chip', part: 'Root', props: { size: ['200'] } },
  ]);
});

it.each([
  "export * from '@sambl/ui'",
  "export * as ui from '@sambl/ui'",
  "const lazy = () => import('@sambl/ui')",
  "const lazy = () => import('@sambl/ui/' + widget)",
  "const ui = import('@sambl/ui'); ui.then(render)",
  "const UI = require('@sambl/ui'); const selected = UI[key]",
  "import * as UI from '@sambl/ui'; register(UI)",
])('protects unbounded UI access alongside concrete sites %s', async (syntax) => {
  const path = await source(`${syntax};
    import { Button } from '@sambl/ui';
    const a = <Button.Root size="400" />;`);
  const { components, sites } = await scanUiUsage(path, config);
  expect(components).toEqual(['*', 'Button']);
  expect(sites).toContainEqual({ component: '*', part: '*', props: {} });
});
