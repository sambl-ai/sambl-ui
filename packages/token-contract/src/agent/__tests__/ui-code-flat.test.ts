import { expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import { createUiCodeReferenceSnapshot, runUiCode, type UiCodeApiManifest } from '../../ui-code';

const api: UiCodeApiManifest = {
  schemaVersion: 1,
  components: {
    link: { exportName: 'Link', parts: [], rootElement: 'a' },
    'semantic-text': { exportName: 'SemanticText', parts: [], rootElement: 'div' },
    separator: {
      exportName: 'Separator',
      parts: [],
      rootElement: 'hr',
      props: { direction: { values: ['horizontal', 'vertical'] } },
    },
    tappable: {
      exportName: 'Tappable',
      parts: [],
      rootElement: 'button',
      props: { disabled: { type: 'boolean', values: ['true', 'false'] } },
    },
    'notification-provider': { exportName: 'NotificationProvider', parts: [] },
  },
};
const reference = createUiCodeReferenceSnapshot(createDefaultTokenContract(), api);
it('uses direct tags for flat components and preserves native void elements and props', () => {
  const code = (component: string, props: Record<string, string>) =>
    runUiCode({ schemaVersion: 1, action: 'code', component, selection: { props } }, reference);
  expect(code('link', {})).toMatchObject({
    ok: true,
    data: { code: expect.stringContaining('<Link href="#usage">View documentation</Link>') },
  });
  expect(code('separator', { direction: 'vertical' })).toMatchObject({
    ok: true,
    data: { code: expect.stringContaining('<Separator direction="vertical" />') },
  });
  expect(code('tappable', { disabled: 'true' })).toMatchObject({
    ok: true,
    data: { code: expect.stringContaining('<Tappable disabled>Choose a project</Tappable>') },
  });
  expect(code('notification-provider', {})).toMatchObject({
    ok: true,
    data: { code: expect.stringContaining('<NotificationProvider toaster=') },
  });
  expect(
    runUiCode(
      {
        schemaVersion: 1,
        action: 'code',
        component: 'semantic-text',
        selection: { dimensions: { variant: 'compact-m' } },
      },
      reference,
    ),
  ).toMatchObject({
    ok: true,
    data: {
      code: expect.stringContaining(
        '<SemanticText variant="compact-m">Project updated</SemanticText>',
      ),
    },
  });
});
it('rejects part selections on flat components', () => {
  for (const selection of [
    { parts: ['Root'] },
    { partProps: { Root: { direction: 'vertical' } } },
  ]) {
    expect(
      runUiCode({ schemaVersion: 1, action: 'code', component: 'separator', selection }, reference),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  }
});

it.each(['Root', 'Icon', 'Underline', 'FocusRing'])(
  'rejects Link.%s in generated examples',
  (part) => {
    expect(
      runUiCode(
        { schemaVersion: 1, action: 'code', component: 'link', selection: { parts: [part] } },
        reference,
      ),
    ).toMatchObject({ ok: false, diagnostics: [{ code: 'INVALID_SELECTION' }] });
  },
);

function linkExample(router: string) {
  return runUiCode(
    { schemaVersion: 1, action: 'code', component: 'link', selection: { inputs: { router } } },
    reference,
  );
}

it.each([
  ['next', "NextLink from 'next/link'", '<NextLink href="/">Home</NextLink>'],
  [
    'tanstack',
    "{ Link as RouterLink } from '@tanstack/react-router'",
    '<RouterLink to="/">Home</RouterLink>',
  ],
])('delegates navigation to the %s router without an extra anchor', (router, binding, child) => {
  expect(linkExample(router)).toMatchObject({
    ok: true,
    data: {
      runtime: { components: ['Link'] },
      code: `import { Link } from '@sambl/ui';\nimport ${binding};\n\n<Link asChild>\n  ${child}\n</Link>;`,
    },
  });
});
it('rejects unknown Link routers', () => {
  expect(linkExample('other')).toMatchObject({
    ok: false,
    diagnostics: [{ code: 'INVALID_SELECTION' }],
  });
});
