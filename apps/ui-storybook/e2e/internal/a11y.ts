import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

type A11yOptions = { include?: string; message?: string };

export async function expectNoA11yViolations(
  page: Page,
  { include, message }: A11yOptions = {},
): Promise<void> {
  let violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations'] | undefined;
  let failure: unknown;
  await expect
    .poll(
      async () => {
        try {
          const builder = new AxeBuilder({ page });
          violations = (await (include ? builder.include(include) : builder).analyze()).violations;
          return 'complete';
        } catch (error) {
          if (error instanceof Error && error.message.includes('Axe is already running'))
            return 'busy';
          failure = error;
          return 'complete';
        }
      },
      { timeout: 10_000, message: 'axe should finish after Storybook accessibility scan' },
    )
    .toBe('complete');
  if (failure !== undefined) throw failure;
  expect(violations, message).toEqual([]);
}
