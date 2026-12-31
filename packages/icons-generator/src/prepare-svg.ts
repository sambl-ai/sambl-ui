import { type CustomPlugin, optimize, type XastElement, type XastParent } from 'svgo';
import type { IconColorMode } from './icons.types';

const forbiddenElements = new Set([
  'script',
  'a',
  'embed',
  'object',
  'discard',
  'mpath',
  'foreignobject',
  'image',
  'iframe',
  'audio',
  'video',
  'animate',
  'animatemotion',
  'animatetransform',
  'set',
  'style',
]);

const checkAttribute = (name: string, value: string): void => {
  if (/^(on|dangerouslySetInnerHTML|ref$|src$)/i.test(name) || /\\|\/\*/.test(value))
    throw new Error(`Event attribute ${name} is not supported in icons`);
  if (/(?:^|:)href$/i.test(name) && !/^#[\w:.-]+$/.test(value))
    throw new Error('Icons may only reference local SVG fragments');
  if (/url\(\s*['"]?(?!#)[^\s'")]/i.test(value) || /expression\s*\(/i.test(value))
    throw new Error('External or executable CSS values are not supported in icons');
};

const validateSvg: CustomPlugin<void> = {
  name: 'validate-static-svg',
  fn: () => {
    const ids = new Set<string>();
    return {
      doctype: {
        enter: () => {
          throw new Error('SVG doctypes are not supported');
        },
      },
      element: {
        enter: (node) => {
          const id = node.attributes.id;
          if (id && ids.has(id)) throw new Error(`Duplicate SVG id: ${id}`);
          if (id) ids.add(id);
          if (
            node.name.includes(':') ||
            /^[A-Z]/.test(node.name) ||
            forbiddenElements.has(node.name.toLowerCase())
          )
            throw new Error(`Unsupported SVG element: ${node.name}`);
          for (const [name, value] of Object.entries(node.attributes)) checkAttribute(name, value);
        },
      },
    };
  },
};

const recolor = (node: XastElement, masked: boolean): void => {
  if (masked) return;
  delete node.attributes.color;
  for (const name of ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']) {
    const value = node.attributes[name];
    if (value && !/^(none|transparent|currentColor|inherit|url\()/i.test(value))
      node.attributes[name] = 'currentColor';
  }
  if (node.name === 'svg') node.attributes.fill ??= 'currentColor';
};

const cleanTree = (
  parent: XastParent,
  mode: IconColorMode,
  inheritedFill = 'black',
  insideMask = false,
): void => {
  parent.children = parent.children.filter(
    (node) => node.type !== 'element' || !['title', 'desc', 'metadata'].includes(node.name),
  );
  for (const node of parent.children) {
    if (node.type !== 'element') continue;
    const originalFill = node.attributes.fill ?? inheritedFill;
    const masked = insideMask || node.name === 'mask' || node.name === 'clipPath';
    if (node.name === 'mask') node.attributes.fill ??= originalFill;
    if (node.attributes.style)
      throw new Error('Convert SVG styles to presentation attributes before generation');
    for (const name of Object.keys(node.attributes)) {
      if (name.startsWith('aria-') || name === 'role' || name === 'tabindex')
        delete node.attributes[name];
    }
    if (mode === 'monochrome') recolor(node, masked);
    cleanTree(node, mode, originalFill, masked);
  }
};

export const prepareSvg = (source: string, colorMode: IconColorMode): string => {
  if (/<!DOCTYPE|<!ENTITY/i.test(source))
    throw new Error('SVG doctypes and entities are not supported');
  let foundSvg = false;
  const result = optimize(source, {
    plugins: [
      validateSvg,
      'convertStyleToAttrs',
      { name: 'cleanupIds', params: { minify: false, remove: true } },
      {
        name: 'sambl-icon-paints',
        fn: (root) => {
          const svg = root.children.find((node) => node.type === 'element' && node.name === 'svg');
          if (svg?.type !== 'element') throw new Error('Expected an SVG root');
          foundSvg = true;
          if (!svg.attributes.viewBox) throw new Error('Prepared icons must have a viewBox');
          const box = svg.attributes.viewBox
            .trim()
            .split(/[\s,]+/)
            .map(Number);
          if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0)
            throw new Error('Invalid SVG viewBox');
          cleanTree(root, colorMode);
        },
      },
    ],
  });
  if (!foundSvg) throw new Error('Expected an SVG root');
  return result.data;
};
