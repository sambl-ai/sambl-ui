import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose, openPlayground } from './choose';

test('Textarea grows, shrinks, wraps by width and offers a fixed rows example', async ({
  page,
}) => {
  await openPlayground(page, '/fields/textarea');
  const textarea = page.frameLocator('iframe').getByRole('textbox');
  await expect(textarea).toHaveAttribute('rows', '1');
  const height = async () => (await textarea.boundingBox())?.height ?? 0;
  const initial = await height();
  await textarea.fill('First\nSecond\nThird\nFourth\nFifth\nSixth');
  const capped = await height();
  expect(capped).toBeGreaterThan(initial);
  expect(await textarea.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
    true,
  );
  await textarea.fill('Short');
  expect(await height()).toBe(initial);
  await textarea.fill('A phrase with enough words to wrap when the editor gets narrower.');
  const wide = await height();
  const surface = page.frameLocator('iframe').locator('[data-sambl-root="textarea"]');
  await surface.evaluate((element) => {
    element.style.width = '160px';
  });
  await expect.poll(height).toBeGreaterThan(wide);
  await surface.evaluate((element) => {
    element.style.removeProperty('width');
  });
  await expect.poll(height).toBe(wide);

  await choose(page, 'Example', 'Auto height without limit');
  await expect(page.getByRole('spinbutton', { name: 'Max rows' })).toHaveCount(0);
  await textarea.fill('First\nSecond\nThird\nFourth\nFifth\nSixth');
  await expect.poll(height).toBeGreaterThan(capped);
  await choose(page, 'Example', 'Fixed height');
  await expect(textarea).toHaveAttribute('rows', '5');
  await expect(page.getByRole('spinbutton', { name: 'Max rows' })).toHaveCount(0);
  const fixed = await height();
  await textarea.fill('First\nSecond\nThird\nFourth\nFifth\nSixth');
  expect(await height()).toBe(fixed);
  expect(Math.abs(fixed - capped)).toBeLessThanOrEqual(1);
  await expect
    .poll(() => textarea.evaluate((element) => element.scrollHeight > element.clientHeight))
    .toBe(true);

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
});

test('keeps row controls, addon and copied JSX in sync with the preview', async ({ page }) => {
  await openPlayground(page, '/fields/textarea');
  await choose(page, 'Example', 'With addon');
  const frame = page.frameLocator('iframe');
  const editor = frame.getByRole('textbox');
  const surface = frame.locator('[data-sambl-root="textarea"]');
  await expect(surface.getByRole('textbox')).toHaveCount(1);
  const end = surface.locator('[data-sambl-addon="end"]');
  await expect(end).toHaveText('0 / 280');
  await page.getByRole('checkbox', { name: 'AddonStart' }).press('Space');
  await expect(surface.locator('[data-sambl-addon="start"]')).toHaveText('Note');
  await expect(end).toHaveCount(1);
  const addonOffsets = () =>
    surface.evaluate((root) => {
      const editor = root.querySelector('textarea');
      if (!editor) throw new Error('Missing textarea control');
      const top = editor.getBoundingClientRect().top;
      return Array.from(root.querySelectorAll('[data-sambl-addon]'), (part) => {
        const box = part.getBoundingClientRect();
        return Math.abs(box.top - top);
      });
    });
  expect(Math.max(...(await addonOffsets()))).toBeLessThanOrEqual(1);
  const rows = page.getByRole('spinbutton', { name: 'Rows', exact: true });
  const limit = page.getByRole('spinbutton', { name: 'Max rows' });
  await rows.fill('2');
  await limit.fill('3');
  await expect(editor).toHaveAttribute('rows', '2');
  await expect(editor).not.toHaveAttribute('maxrows');
  const height = () => editor.evaluate((node) => node.clientHeight);
  const initial = await height();
  await editor.fill('a\nb\nc\nd\ne');
  await expect.poll(height).toBeGreaterThan(initial);
  await expect(end).toHaveText('9 / 280');
  expect(Math.max(...(await addonOffsets()))).toBeLessThanOrEqual(1);
  const capped = await height();
  await limit.fill('4');
  await expect.poll(height).toBeGreaterThan(capped);
  await expect(editor).toHaveValue('a\nb\nc\nd\ne');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const jsx = page.locator('pre[aria-label="Generated JSX"]');
  await expect(jsx).toContainText('rows={2}');
  await expect(jsx).toContainText('maxRows={4}');
  await expect(jsx).toContainText('<Textarea.Root');
  await expect(jsx).toContainText('<Textarea.AddonStart>');
  await expect(jsx).toContainText('<Textarea.AddonEnd>');
  await expect(jsx).toContainText('<CharacterCount');
  await expect(jsx).not.toContainText('HStack');
  await expect(page.locator('pre[aria-label="CLI command"]')).toContainText('--prop maxRows=4');
  await choose(page, 'Example', 'Fixed height');
  await rows.fill('6');
  await expect(jsx).toContainText('rows={6}');
  await expect(jsx).not.toContainText('maxRows');
  await expect(jsx).not.toContainText('Textarea.Addon');
});

test('aligns both textarea addons independently with one or several lines', async ({ page }) => {
  await openPlayground(page, '/fields/textarea');
  await choose(page, 'Example', 'Fixed height');
  await page.getByRole('checkbox', { name: 'AddonStart' }).press('Space');
  await page.getByRole('checkbox', { name: 'AddonEnd' }).press('Space');
  const surface = page.frameLocator('iframe').locator('[data-sambl-root="textarea"]');
  const editor = surface.getByRole('textbox');
  const start = surface.locator('[data-sambl-addon="start"]');
  const end = surface.locator('[data-sambl-addon="end"]');
  await expect(start).toBeVisible();
  await expect(end).toBeVisible();
  const positions = () =>
    surface.evaluate((root) => {
      const control = root.querySelector('textarea');
      const first = root.querySelector('[data-sambl-addon="start"]');
      const last = root.querySelector('[data-sambl-addon="end"]');
      if (!control || !first || !last) throw new Error('Missing textarea part');
      const editorBox = control.getBoundingClientRect();
      const startBox = first.getBoundingClientRect();
      const endBox = last.getBoundingClientRect();
      const middle = (box: DOMRect) => box.top + box.height / 2;
      return {
        startTop: Math.abs(startBox.top - editorBox.top),
        endTop: Math.abs(endBox.top - editorBox.top),
        startMiddle: Math.abs(middle(startBox) - middle(editorBox)),
        endMiddle: Math.abs(middle(endBox) - middle(editorBox)),
        startBottom: Math.abs(startBox.bottom - editorBox.bottom),
        endBottom: Math.abs(endBox.bottom - editorBox.bottom),
      };
    });
  expect((await positions()).startTop).toBeLessThanOrEqual(1);
  expect((await positions()).endTop).toBeLessThanOrEqual(1);
  await editor.fill('First\nSecond\nThird\nFourth\nFifth');
  expect((await positions()).startTop).toBeLessThanOrEqual(1);
  expect((await positions()).endTop).toBeLessThanOrEqual(1);
  await choose(page, 'AddonStart alignment', 'Center');
  expect((await positions()).startMiddle).toBeLessThanOrEqual(1);
  expect((await positions()).endTop).toBeLessThanOrEqual(1);
  await choose(page, 'AddonEnd alignment', 'Bottom');
  expect((await positions()).startMiddle).toBeLessThanOrEqual(1);
  expect((await positions()).endBottom).toBeLessThanOrEqual(1);
  await choose(page, 'AddonStart alignment', 'Bottom');
  await choose(page, 'AddonEnd alignment', 'Top');
  expect((await positions()).startBottom).toBeLessThanOrEqual(1);
  expect((await positions()).endTop).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  const jsx = page.locator('pre[aria-label="Generated JSX"]');
  await expect(jsx).toContainText('<Textarea.AddonStart alignSelf="flex-end">');
  await expect(jsx).toContainText('<Textarea.AddonEnd>');
  await expect(page.locator('pre[aria-label="CLI command"]')).toContainText(
    '--part-prop AddonStart.alignSelf=flex-end',
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
});
