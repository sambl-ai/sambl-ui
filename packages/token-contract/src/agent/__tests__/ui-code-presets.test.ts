import { expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import {
  createUiCodeReferenceSnapshot,
  generateUiCode,
  getUiCodeComponent,
  type UiCodeApiManifest,
} from '../../ui-code';

const api: UiCodeApiManifest = {
  schemaVersion: 1,
  package: { name: '@sambl/ui', version: '0.1.0' },
  components: {
    typography: { exportName: 'Typography', parts: [], rootElement: 'span' },
    button: {
      exportName: 'Button',
      parts: ['Root', 'Label', 'Icon'],
      rootElement: 'button',
    },
    'flex-button': {
      exportName: 'FlexButton',
      parts: ['Root', 'Content', 'Icon'],
      rootElement: 'button',
    },
  },
};
it('uses the same preset choices in direct lookups and portable examples', () => {
  const contract = createDefaultTokenContract();
  const snapshot = createUiCodeReferenceSnapshot(contract, api);
  for (const name of Object.keys(api.components)) {
    const root = name === 'typography';
    const entry = getUiCodeComponent(contract, name, root ? 'library' : 'items', api);
    if (!entry) throw new Error(name);
    expect(entry).toEqual(snapshot.components.find((c) => c.name === name));
    const part = name === 'button' ? 'Label' : 'Content';
    const presets = (root ? entry.publicProps : entry.partProps?.[part])?.preset?.values ?? [];
    expect(new Set(presets.map((s) => s.split('.')[0]))).toEqual(
      new Set(['text', 'compact', 'semantic', 'display']),
    );
    const generate = (preset: string, parts: string[] = []) =>
      generateUiCode(entry, {
        apiManifest: api,
        parts,
        ...(root ? { props: { preset } } : { partProps: { [part]: { preset } } }),
      });
    for (const preset of presets) expect(generate(preset).code).toContain(`preset="${preset}"`);
    if (name === 'button') {
      expect(entry.partProps).not.toHaveProperty('Content');
      expect(generate('compact.300.default').code).toContain(
        '<Button.Label preset="compact.300.default">',
      );
      expect(() =>
        generateUiCode(entry, {
          apiManifest: api,
          partProps: { Content: { preset: 'compact.300.default' } },
        }),
      ).toThrow(/Unknown part Content/);
    }
    expect(() => generate('unknown')).toThrow();
    if (!root) expect(() => generate('compact.300.default', ['Icon'])).toThrow(/text composition/);
  }
});
