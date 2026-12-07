import { expect, test, type Page } from '@playwright/test';
import { completeOnboarding, expectNoA11yViolations, signUpAndVerify } from './helpers';

/**
 * Phase 2 acceptance: an admin creates a technology + concept + section in the UI, a different person
 * reviews it, the admin publishes, and an anonymous learner reads it and switches language.
 */
test('author → review → publish → learner view', async ({ browser }) => {
  test.setTimeout(120_000);
  const reviewerCtx = await browser.newContext();
  const reviewer = await reviewerCtx.newPage();
  await signUpAndVerify(reviewer, 'Rita Reviewer', 'reviewer@e2e.test');
  await completeOnboarding(reviewer);

  const editorCtx = await browser.newContext();
  const editor = await editorCtx.newPage();
  await signUpAndVerify(editor, 'Eddie Editor', 'editor@e2e.test');
  await completeOnboarding(editor);

  // grant the reviewer role
  await editor.goto('/admin/users');
  await editor.getByRole('searchbox', { name: 'Search users' }).fill('reviewer@e2e.test');
  const row = editor.getByRole('row', { name: /reviewer@e2e\.test/ });
  await row.getByLabel('Role to grant reviewer@e2e.test').selectOption('reviewer');
  await row.getByRole('button', { name: 'Grant' }).click();
  await expect(
    row.getByRole('button', { name: 'Remove reviewer role from reviewer@e2e.test' }),
  ).toBeVisible();

  // category + technology
  await editor.getByRole('link', { name: 'Technologies' }).click();
  await editor.getByRole('button', { name: 'New category' }).click();
  await editor.getByLabel('Category name').fill('Developer Tools');
  await editor.getByRole('button', { name: 'Create category' }).click();
  await editor.getByRole('button', { name: 'New technology' }).click();
  await editor.getByLabel('Name', { exact: true }).fill('Git');
  await editor.getByLabel('Slug', { exact: true }).fill('git');
  await editor.getByLabel('Category', { exact: true }).selectOption('developer-tools');
  await editor.getByLabel('Kind').selectOption('tool');
  await editor.getByLabel('Official documentation URL').fill('https://git-scm.com/doc');
  await editor.getByRole('button', { name: 'Create technology' }).click();
  const gitRow = editor.getByRole('listitem').filter({ hasText: 'Developer Tools' });
  await gitRow.getByRole('button', { name: 'Publish' }).click();
  await expect(gitRow.getByText('Published')).toBeVisible();
  await expectNoA11yViolations(editor);

  // concept
  await editor.getByRole('link', { name: 'Content', exact: true }).click();
  await editor.getByRole('button', { name: 'New concept' }).click();
  await editor.getByLabel('Title').fill('Git Commits');
  await expect(editor.getByLabel('Slug')).toHaveValue('git-commits');
  await editor.getByLabel('Primary technology').selectOption('git');
  await editor.getByRole('button', { name: 'Create concept' }).click();
  await expect(editor).toHaveURL(/\/admin\/content\/git-commits$/);
  await expect(editor.getByRole('button', { name: 'Publish concept' })).toBeDisabled();
  await expectNoA11yViolations(editor);

  // section with a paragraph and a code block in two languages
  await editor.getByRole('link', { name: 'Write What is it? (Beginner)' }).click();
  await editor
    .getByRole('region', { name: 'Block 1: Paragraph' })
    .getByLabel('Text')
    .fill('A **commit** records a snapshot of your staged changes.');
  await editor.getByLabel('Block type').selectOption('code_variants');
  await editor.getByRole('button', { name: 'Add block' }).click();
  const variants = editor.getByRole('region', { name: 'Block 2: Code in several languages' });
  await variants.getByLabel('Java', { exact: true }).fill('System.out.println("committed");');
  await variants.getByLabel('Python', { exact: true }).fill('print("committed")');
  await editor.getByRole('button', { name: 'Save draft' }).click();
  await expect(editor.getByText('Draft saved.')).toBeVisible();
  await expectNoA11yViolations(editor);
  await editor.getByRole('button', { name: 'Submit for review' }).click();
  await expect(editor.getByText('Submitted. A reviewer can now approve it.')).toBeVisible();

  // the author cannot approve their own revision
  await editor.goto('/admin/content/review');
  await editor.getByRole('link', { name: 'Beginner · What is it?' }).click();
  await expect(editor).toHaveURL(/\/admin\/content\/review\/[^/]+$/);
  await expect(editor.getByRole('main').getByText('In review', { exact: true })).toBeVisible();
  await expect(editor.getByRole('button', { name: 'Approve' })).toBeDisabled();

  // reviewer approves
  await reviewer.reload();
  await reviewer.getByRole('link', { name: 'Review' }).click();
  await expect(reviewer.getByRole('heading', { name: 'Content review' })).toBeVisible();
  await reviewer.getByRole('link', { name: 'Beginner · What is it?' }).click();
  await expect(reviewer.getByText('Written by Eddie Editor.')).toBeVisible();
  await expectNoA11yViolations(reviewer);
  await reviewer.getByRole('button', { name: 'Approve' }).click();
  await expect(reviewer.getByText('Approved — not published').first()).toBeVisible();
  await expect(reviewer.getByText('Approved. An admin will publish it.')).toBeVisible();

  // editor publishes the section and the concept
  await editor.goto('/admin/content/git-commits');
  await editor.getByRole('button', { name: 'Publish 1 approved' }).click();
  await expect(editor.getByText('Published v1')).toBeVisible();
  await editor.getByRole('button', { name: 'Publish concept' }).click();
  await expect(editor.getByRole('button', { name: 'Unpublish concept' })).toBeVisible();

  // anonymous learner
  const learnerCtx = await browser.newContext();
  const learner = await learnerCtx.newPage();
  await learner.goto('/learn');
  await expect(learner.getByRole('heading', { name: 'Developer Tools' })).toBeVisible();
  await expectNoA11yViolations(learner);
  await learner.getByRole('link', { name: /Git/ }).first().click();
  await expect(learner.getByRole('heading', { name: 'Git', exact: true })).toBeVisible();
  await learner.getByRole('link', { name: /Git Commits/ }).click();
  await expect(learner.getByRole('heading', { name: 'Git Commits', level: 1 })).toBeVisible();
  await expectNoA11yViolations(learner);

  const paragraph = learner.getByText('records a snapshot of your staged changes');
  const code = () => learner.getByRole('region', { name: 'What is it?' }).locator('pre');
  await learner.getByLabel('Language').selectOption('java');
  await expect(code()).toContainText('System.out.println("committed");');
  const before = await paragraph.innerHTML();
  await learner.getByLabel('Language').selectOption('python');
  await expect(code()).toContainText('print("committed")');
  await expect(code()).not.toContainText('System.out');
  expect(await paragraph.innerHTML()).toBe(before);
  await expect(learner).toHaveURL(/lang=python/);
  // the lesson also passes accessibility checks in dark mode
  await learner.emulateMedia({ colorScheme: 'dark' });
  await expect(learner.locator('html')).toHaveClass(/dark/);
  await expectNoA11yViolations(learner);
  await learner.emulateMedia({ colorScheme: 'light' });

  // typo-tolerant search
  await searchFor(learner, 'git comit');
  await learnerCtx.close();
  await editorCtx.close();
  await reviewerCtx.close();
});

async function searchFor(page: Page, q: string) {
  await page
    .getByRole('button', { name: /Search/ })
    .first()
    .click();
  await page.getByRole('combobox', { name: 'Search' }).fill(q);
  await expect(page.getByRole('option', { name: /Git Commits/ })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/concepts\/git-commits/);
}
