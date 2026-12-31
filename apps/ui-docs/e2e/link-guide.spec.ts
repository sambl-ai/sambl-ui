import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('shows copyable router examples with a single Link anchor', async ({ page }) => {
  await page.goto('/actions/link#anatomy');
  const anatomy = page.locator('#anatomy');
  await expect(anatomy.getByRole('heading', { name: 'Client-side navigation' })).toBeVisible();
  for (const [router, tag] of [
    ['next', '<NextLink href="/">'],
    ['tanstack', '<RouterLink to="/">'],
  ]) {
    await expect(anatomy).toContainText(`pnpm sambl-ui-gen code link --input router=${router}`);
    await expect(anatomy).toContainText(tag);
  }
  await expect(anatomy).not.toContainText('Link.Root');
  const report = await new AxeBuilder({ page }).analyze();
  expect(report.violations.map((v) => v.id)).toEqual([]);
});
