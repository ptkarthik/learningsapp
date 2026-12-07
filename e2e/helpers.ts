import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const PASSWORD = 'correct horse battery staple';

export async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

/** Read the newest link sent to an address from the development mailbox API. */
export async function mailLink(page: Page, email: string, subjectContains: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const res = await page.request.get('/api/v1/dev/mailbox');
      const mails = (await res.json()) as { to: string; subject: string; text: string }[];
      link = mails
        .find((m) => m.to === email && m.subject.includes(subjectContains))
        ?.text.match(/https?:\/\/\S+/)?.[0];
      return link;
    })
    .toBeTruthy();
  return link!;
}

export async function signUpAndVerify(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await page.goto(await mailLink(page, email, 'Verify'));
  await expect(page).toHaveURL(/\/onboarding/);
}

export async function completeOnboarding(page: Page) {
  await page.getByRole('radio', { name: 'SDET', exact: true }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Some experience/ }).check();
  await page.getByLabel('Preferred programming language').selectOption('typescript');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Playwright').selectOption('intermediate');
  await page.getByLabel('Java', { exact: true }).selectOption('beginner');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: 'Interview-focused explanation' }).check();
  await page.getByLabel('Weekly learning goal (minutes)').fill('240');
  await page.getByRole('button', { name: 'Finish and go to dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}
