import { expect, test } from '@playwright/test';
import { PASSWORD, completeOnboarding, expectNoA11yViolations, mailLink, signUpAndVerify } from './helpers';

test('landing page is accessible and links to sign-up', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Learn how technology actually works');
  await expectNoA11yViolations(page);
  await page.getByRole('link', { name: 'Create a free account' }).click();
  await expect(page).toHaveURL(/\/sign-up/);
  await expectNoA11yViolations(page);
});

test('protected pages redirect anonymous visitors to sign-in', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fdashboard/);
  await expectNoA11yViolations(page);
});

test('sign-up form validates input before submitting', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your name')).toBeVisible();
  await expect(page.getByText('Enter a valid email address')).toBeVisible();
  await expect(page.getByText('Use at least 10 characters')).toBeVisible();
  await expect(page).toHaveURL(/\/sign-up/);
});

test('new learner signs up, verifies, onboards, edits profile, signs out and back in', async ({ page }) => {
  const email = 'asha@e2e.test';
  await signUpAndVerify(page, 'Asha Rao', email);

  // cannot skip onboarding
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/onboarding/);
  await expectNoA11yViolations(page);

  await completeOnboarding(page);
  await expect(page.getByRole('heading', { name: 'Welcome back, Asha' })).toBeVisible();
  await expect(page.getByText('Goal: SDET')).toBeVisible();
  await expect(page.getByText('Preferred language: TypeScript')).toBeVisible();
  await expect(page.getByText('No learning time recorded yet')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Weekly goal progress' })).toHaveAttribute(
    'aria-valuemax',
    '240',
  );
  const skills = page.locator('li', { hasText: 'Playwright' });
  await expect(skills).toContainText('intermediate');
  await expectNoA11yViolations(page);

  // learners do not see admin navigation and are refused by the admin area
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await page.goto('/admin');
  await expect(page.getByText('Admins only')).toBeVisible();

  // profile settings persist
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Profile settings' }).click();
  await expect(page.getByLabel('Display name')).toHaveValue('Asha Rao');
  await page.getByLabel('Display name').fill('Asha R');
  await page.getByLabel('Explanation style').selectOption('technical');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Explanation style')).toHaveValue('technical');
  await expectNoA11yViolations(page);

  // sign out, then sign in again and land on the requested page
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto('/settings/profile');
  await expect(page).toHaveURL(/next=%2Fsettings%2Fprofile/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong password here');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/settings\/profile/);
  await expect(page.getByLabel('Display name')).toHaveValue('Asha R');
});

test('unverified accounts cannot sign in and can resend verification', async ({ page }) => {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('Late Verifier');
  await page.getByLabel('Email').fill('late@e2e.test');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.getByText('Development mode')).toBeVisible();

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill('late@e2e.test');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Verify your email before signing in.')).toBeVisible();
  await page.getByRole('link', { name: 'Resend verification email' }).click();
  await page.getByRole('button', { name: 'Resend verification email' }).click();
  await expect(page.getByText('A new link is on its way.')).toBeVisible();
});

test('password reset flow', async ({ page }) => {
  const email = 'reset@e2e.test';
  await signUpAndVerify(page, 'Reset Person', email);
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();
  await page.goto(await mailLink(page, email, 'Reset'));
  await expect(page).toHaveURL(/\/reset-password\?token=/);
  await page.getByLabel('New password').fill('a brand new password');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Password updated.')).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('a brand new password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/onboarding/);
});
