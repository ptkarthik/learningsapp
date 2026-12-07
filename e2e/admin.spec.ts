import { expect, test } from '@playwright/test';
import { completeOnboarding, expectNoA11yViolations, signUpAndVerify } from './helpers';

test('bootstrap super admin manages roles and sees the audit trail', async ({ browser }) => {
  // a learner to manage
  const learnerCtx = await browser.newContext();
  const learner = await learnerCtx.newPage();
  await signUpAndVerify(learner, 'Ravi Kumar', 'ravi@e2e.test');

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signUpAndVerify(page, 'Admin Person', 'admin@e2e.test');
  await completeOnboarding(page);

  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible();
  await expect(page.getByText('Healthy')).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('searchbox', { name: 'Search users' }).fill('ravi');
  const row = page.getByRole('row', { name: /ravi@e2e\.test/ });
  await expect(row).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(2); // header + Ravi
  await row.getByLabel('Role to grant ravi@e2e.test').selectOption('reviewer');
  await row.getByRole('button', { name: 'Grant' }).click();
  await expect(row.getByRole('button', { name: 'Remove reviewer role from ravi@e2e.test' })).toBeVisible();
  await expectNoA11yViolations(page);

  await row.getByRole('button', { name: 'Remove reviewer role from ravi@e2e.test' }).click();
  await expect(row.getByRole('button', { name: 'Remove reviewer role from ravi@e2e.test' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByRole('cell', { name: 'role.granted' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'role.revoked' })).toBeVisible();

  await ctx.close();
  await learnerCtx.close();
});
