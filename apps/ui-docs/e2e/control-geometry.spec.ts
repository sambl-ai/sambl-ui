import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { choose, openPlayground } from './choose';

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
}

test('single Slider fills from the minimum through its thumb and keeps range handles bounded', async ({
  page,
}) => {
  await openPlayground(page, '/selection/slider');
  await page.getByLabel('Max', { exact: true }).fill('5');
  await page.getByLabel('Default value', { exact: true }).fill('3');
  const frame = page.frameLocator('iframe');
  const track = frame.locator('[data-scope="slider"][data-part="track"]');
  const fill = frame.locator('[data-scope="slider"][data-part="range"]');
  const thumb = frame.getByRole('slider');
  const measure = async () => {
    const [trackBox, fillBox, thumbBox] = await Promise.all([
      track.boundingBox(),
      fill.boundingBox(),
      thumb.boundingBox(),
    ]);
    if (!trackBox || !fillBox || !thumbBox) throw Error('Missing slider geometry');
    return { trackBox, fillBox, thumbBox };
  };
  await expect(thumb).toHaveAttribute('aria-valuenow', '3');
  await expect(thumb).toHaveAttribute('aria-valuemax', '5');
  const initial = await measure();
  expect(initial.fillBox.x).toBeCloseTo(initial.trackBox.x, 0);
  expect(initial.fillBox.x + initial.fillBox.width).toBeCloseTo(
    initial.thumbBox.x + initial.thumbBox.width / 2,
    0,
  );
  expect(initial.fillBox.width).toBeGreaterThan(initial.trackBox.width / 2);

  await thumb.press('Home');
  await expect(thumb).toHaveAttribute('aria-valuenow', '0');
  const minimum = await measure();
  expect(minimum.fillBox.x + minimum.fillBox.width).toBeCloseTo(
    minimum.thumbBox.x + minimum.thumbBox.width / 2,
    0,
  );
  await thumb.press('ArrowRight');
  await expect(thumb).toHaveAttribute('aria-valuenow', '1');
  expect((await measure()).fillBox.width).toBeGreaterThan(0);
  await thumb.press('End');
  await expect(thumb).toHaveAttribute('aria-valuenow', '5');
  const maximum = await measure();
  expect(maximum.fillBox.x + maximum.fillBox.width).toBeCloseTo(
    maximum.thumbBox.x + maximum.thumbBox.width / 2,
    0,
  );
  await thumb.press('ArrowRight');
  await expect(thumb).toHaveAttribute('aria-valuenow', '5');

  await track.click({
    position: { x: initial.trackBox.width * 0.4, y: initial.trackBox.height / 2 },
  });
  await expect(thumb).toHaveAttribute('aria-valuenow', '2');
  const pointer = await measure();
  expect(pointer.fillBox.x + pointer.fillBox.width).toBeCloseTo(
    pointer.thumbBox.x + pointer.thumbBox.width / 2,
    0,
  );

  await choose(page, 'Example', 'Range');
  await expect(thumb).toHaveCount(2);
  const [start, end, between] = await Promise.all([
    thumb.first().boundingBox(),
    thumb.last().boundingBox(),
    fill.boundingBox(),
  ]);
  if (!start || !end || !between) throw Error('Missing range slider geometry');
  expect(between.x).toBeCloseTo(start.x + start.width / 2, 0);
  expect(between.x + between.width).toBeCloseTo(end.x + end.width / 2, 0);
  await audit(page);
});

test('Select chevron stays at the trigger end with a placeholder and a selection', async ({
  page,
}) => {
  await page.goto('/selection/select');
  const frame = page.frameLocator('iframe');
  const trigger = frame.getByRole('combobox', { name: 'Choose a team' });
  async function checkAlignment() {
    const [button, chevron] = await Promise.all([
      trigger.boundingBox(),
      trigger.locator('svg').last().boundingBox(),
    ]);
    if (!button || !chevron) throw Error('Missing Select trigger geometry');
    const inset = button.x + button.width - (chevron.x + chevron.width);
    expect(inset).toBeGreaterThan(8);
    expect(inset).toBeLessThan(40);
  }
  for (const example of [
    'Simple',
    'Grouped items',
    'Custom item',
    'Item loading',
    'Controlled value',
  ]) {
    await choose(page, 'Example', example);
    await expect(trigger).toContainText('Select a team');
    await checkAlignment();
    await trigger.click();
    await frame.getByRole('option').filter({ hasText: 'Design' }).first().click();
    await expect(trigger).toContainText('Design');
    await checkAlignment();
  }
  await audit(page);
});
