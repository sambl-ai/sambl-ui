import { createDefaultTokenContract } from '@sambl/token-contract';
import { expect, it } from 'vitest';
import { compileUiConfig, createUiRuntimeConfig } from '..';

it('emits one owned focus indicator and a font fallback for an external consumer', () => {
  const css = createUiRuntimeConfig(compileUiConfig(createDefaultTokenContract())).css;
  expect(css).toContain('.input__value:focus-visible{outline:none !important;}');
  expect(css).toContain('.textarea__value');
  expect(css).toContain('.textarea__addon');
  expect(css).toContain(':has(textarea[aria-invalid="true"])) .textarea__addon');
  expect(css).toContain(':has(textarea:disabled)) .textarea__addon');
  expect(css).toContain('.input__value::-webkit-search-cancel-button{display:none;}');
  expect(css).toContain(
    '.button__root:focus-visible:has(> .button__focus-ring){outline:none !important;}',
  );
  expect(css).toContain(
    '--fonts-core-typography-font-family-default:Geist, ui-sans-serif, system-ui, sans-serif;',
  );
});

it('retains focus when a project omits default focus tokens', () => {
  const contract = createDefaultTokenContract();
  delete contract.components.items.input.states;
  delete contract.components.items.button.states;
  const css = createUiRuntimeConfig(compileUiConfig(contract)).css;
  expect(css).toContain('.input__value:focus-visible{outline:2px solid currentColor;');
  expect(css).not.toContain('.button__root:focus-visible:has(> .button__focus-ring){outline:none');
});

it('maps Figma editor layers onto real DOM targets without exposing extra parts', () => {
  const css = createUiRuntimeConfig(compileUiConfig(createDefaultTokenContract())).css;
  expect(css).not.toContain('[data-sambl-input-content]');
  for (const name of ['input', 'textarea', 'inline-input']) {
    expect(css).not.toMatch(new RegExp(`\\.${name}__(cursor|placeholder|mask|icon)\\b`));
    expect(css).toContain(`.${name}__root > [data-sambl-mask-guide]`);
  }
  expect(css).toContain('::placeholder');
  expect(css).toContain('caret-color:var(');
  expect(css).toContain('[data-sambl-mask-guide]{color:var(');
});

it('keeps Link decorations on the anchor when the project only uses Link', () => {
  const compiled = compileUiConfig(createDefaultTokenContract(), {}, { platform: 'web' });
  const { css } = createUiRuntimeConfig(compiled, { components: ['Link'] });
  expect(css).toContain('.link__root:focus-visible');
  expect(css).toContain('outline-style:solid');
  expect(css).toContain('outline-color:var(--colors-semantic-colors-border-brand-extra-primary)');
  expect(css).toContain('--link-underline-thickness:var(--border-widths-core-stroke-100)');
  expect(css).toContain('text-decoration-thickness:var(--link-underline-thickness, auto)');
  expect(css).not.toMatch(/\.link__(?:focus-ring|underline|icon)/);
});
