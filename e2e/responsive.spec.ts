import { expect, test } from '@playwright/test';

test('theme choice persists across reloads', async ({ page }) => {
  await page.goto('/design');
  await page.getByRole('button', { name: 'Change theme' }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Change theme' }).click();
  await page.getByRole('menuitemradio', { name: 'Light' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('pages have no horizontal overflow', async ({ page }) => {
  for (const path of [
    '/',
    '/sign-in',
    '/sign-up',
    '/design',
    '/learn',
    '/search?q=git',
    '/concepts/git-commits',
  ]) {
    const res = await page.goto(path);
    // the lesson exists only after content.spec has published it (desktop project); skip it otherwise
    if (path.startsWith('/concepts/') && res?.status() === 404) continue;
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `${path} overflows horizontally`).toBeLessThanOrEqual(0);
  }
});
