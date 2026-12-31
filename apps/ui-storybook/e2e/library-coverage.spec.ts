import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { expectNoA11yViolations } from './internal/a11y';

type StoryEntry = { id: string; title: string; name: string; type: string };
type StoryIndex = { entries: Record<string, StoryEntry> };
const storyUrl = (id: string): string => `/iframe.html?id=${id}&viewMode=story`;

async function readIndex(request: APIRequestContext): Promise<StoryIndex> {
  const response = await request.get('/index.json');
  expect(response.ok(), 'Storybook index must load').toBe(true);
  return (await response.json()) as StoryIndex;
}

function findStory(index: StoryIndex, title: string, name: string): StoryEntry {
  const entry = Object.values(index.entries).find(
    (candidate) =>
      candidate.type === 'story' && candidate.title === title && candidate.name === name,
  );
  if (!entry) throw new Error(`Missing Storybook story: ${title} / ${name}`);
  return entry;
}

function capturePageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('Storybook presents component sets through usable compositions', async ({ request }) => {
  const index = await readIndex(request);
  for (const [title, name] of [
    ['Compositions/Accordion', 'Playground'],
    ['Primitives/Input', 'Options'],
    ['Compositions/Cell', 'With Addons'],
    ['Compositions/Segmented Control', 'Playground'],
    ['Compositions/Modal', 'Playground'],
    ['Compositions/Tooltip', 'Playground'],
  ])
    expect(findStory(index, title, name).id).toBeTruthy();
  for (const title of [
    'Compositions/Modal',
    'Compositions/Tooltip',
    'Compositions/Popup',
    'Primitives/Toast',
  ]) {
    expect(
      Object.values(index.entries).some(
        (entry) => entry.title === title && entry.name === 'All Variants',
      ),
    ).toBe(false);
  }
});

test('runtime variant matrices omit synthetic interaction state', async ({ page, request }) => {
  const index = await readIndex(request);
  const story = findStory(index, 'Primitives/Button', 'All Variants');
  await page.goto(storyUrl(story.id));
  const cases = page.locator('[data-variant-grid] [data-variant]');
  await expect(cases.first()).toBeVisible();
  expect(await cases.count()).toBeGreaterThan(1);
  await expect(
    page.locator(
      '[data-figma-variant], [data-hover], [data-active], [data-focus-visible], [data-focus]',
    ),
  ).toHaveCount(0);
  const labels = await cases.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-variant') ?? ''),
  );
  expect(labels.every((label) => !label.includes('State:'))).toBe(true);
});

test('feedback examples open, dismiss, and remain accessible', async ({ page, request }) => {
  test.setTimeout(90_000);
  const index = await readIndex(request);
  const errors = capturePageErrors(page);
  for (const [name, trigger, dialog] of [
    ['Popup', 'Open popup', 'Dialog title'],
    ['Modal', 'Open modal', 'Confirm action'],
  ] as const) {
    await page.goto(storyUrl(findStory(index, `Compositions/${name}`, 'Playground').id));
    const button = page.getByRole('button', { name: trigger });
    await button.click();
    const surface = page.getByRole('dialog', { name: dialog });
    await expect(surface).toBeVisible();
    await expectNoA11yViolations(page, { message: `${name} a11y` });
    await page.keyboard.press('Escape');
    await expect(surface).toBeHidden();
    await expect(button).toBeFocused();
  }
  await page.goto(storyUrl(findStory(index, 'Compositions/Tooltip', 'Playground').id));
  await page.getByRole('button', { name: 'Show tooltip' }).click();
  await expect(page.getByRole('tooltip')).toBeVisible();
  expect(errors).toEqual([]);
});

test('notification examples display toast, snackbar actions, and placement trigger', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const index = await readIndex(request);
  const errors = capturePageErrors(page);
  for (const title of ['Primitives/Toast', 'Compositions/Notification Provider']) {
    await page.goto(storyUrl(findStory(index, title, 'Playground').id));
    await page.getByRole('button', { name: 'Show toast' }).click();
    await expect(page.getByText('Changes saved')).toBeVisible();
    await expectNoA11yViolations(page, { message: `${title} a11y` });
  }
  await page.goto(storyUrl(findStory(index, 'Primitives/Snackbar', 'Playground').id));
  await page.getByRole('button', { name: 'Show neutral snackbar' }).click();
  await expect(page.getByText('Neutral notification')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expectNoA11yViolations(page, { message: 'Snackbar a11y' });
  await page.getByRole('button', { name: 'Close snackbar' }).click();
  await expect(page.getByText('Neutral notification')).toBeHidden();
  expect(errors).toEqual([]);
});

test('two notifications use the live contract gap for their rendered spacing', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=components-content-and-notifications--toast-and-snackbar&viewMode=story',
  );
  const trigger = page.getByRole('button', { name: 'Show toast', exact: true });
  await trigger.click();
  await trigger.click();
  const group = page.locator('[data-sambl-root="notification-provider"]').filter({
    has: page.locator('.toast__root'),
  });
  const toasts = group.locator('.toast__root');
  await expect(toasts).toHaveCount(2);
  const geometry = await group.evaluate((element) => {
    const probe = document.createElement('div');
    // The provider gap aliases core.space.200; compiled recipes collapse pure alias chains.
    probe.style.width = 'var(--spacing-core-space-200)';
    element.append(probe);
    const tokenGap = Number.parseFloat(getComputedStyle(probe).width);
    probe.remove();
    const boxes = [...element.querySelectorAll('.toast__root')]
      .map((toast) => toast.getBoundingClientRect())
      .sort((left, right) => left.top - right.top);
    const first = boxes[0];
    const second = boxes[1];
    return {
      tokenGap,
      cssGap: Number.parseFloat(getComputedStyle(element).gap),
      visualGap: first && second ? second.top - first.bottom : Number.NaN,
    };
  });
  expect(geometry.tokenGap).toBeGreaterThan(0);
  expect(geometry.cssGap).toBeCloseTo(geometry.tokenGap, 0);
  expect(geometry.visualGap).toBeCloseTo(geometry.tokenGap, 0);
});
