import { expect, test, type Page } from '@playwright/test';

/**
 * The spec's smoke flow against a running, seeded stack (`pnpm seed` in the backend):
 * login → a lead posted to intake appears live → drag it on the pipeline → edit a routing
 * rule → simulate. Uses the seeded admin; restores what it changes.
 */
const ADMIN = { email: 'admin@leadflow.dev', password: 'Demo1234!' };

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/leads/);
}

test('login → live lead → pipeline drag → edit rule → simulate', async ({ page, request }) => {
  await login(page);
  await expect(page.getByText('Live', { exact: true })).toBeVisible();

  // A lead posted to the public intake shows up without a reload (spec: within 3 s).
  const tag = Date.now().toString(36);
  const email = `e2e.${tag}@northwindsoftware.io`;
  const posted = await request.post('/api/v1/intake/form/website', { data: { email, first_name: 'Eve', last_name: `E2E ${tag}`, message: 'Can we get a demo?' } });
  expect(posted.status()).toBe(202);
  const row = page.getByTestId('lead-row').filter({ hasText: `Eve E2E ${tag}` });
  await expect(row).toBeVisible({ timeout: 3_000 });
  await expect(row.getByRole('button', { name: /^Score \d+/ })).toBeVisible({ timeout: 5_000 });

  // Detail: the assignment explanation is visible.
  await row.getByRole('link', { name: `Eve E2E ${tag}` }).click();
  await expect(page.getByTestId('assignment-explanation')).toContainText("Rule '");

  // Pipeline: drag the new lead from New to Contacted.
  await page.getByRole('link', { name: 'Pipeline' }).click();
  const card = page.getByTestId('column-NEW').getByTestId('pipeline-card').filter({ hasText: `Eve E2E ${tag}` });
  await expect(card).toBeVisible();
  const target = page.getByTestId('column-CONTACTED');
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height - 8);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 15 });
  await page.mouse.up();
  await expect(page.getByText('Moved to Contacted')).toBeVisible();
  await expect(target.getByTestId('pipeline-card').filter({ hasText: `Eve E2E ${tag}` })).toBeVisible();

  // Routing: rename a rule, then put the name back.
  await page.getByRole('link', { name: 'Routing' }).click();
  await page.getByRole('button', { name: 'Edit Rest of world' }).click();
  const name = page.getByLabel('Name');
  await name.fill(`Rest of world ${tag}`);
  await page.getByRole('button', { name: 'Save rule' }).click();
  await expect(page.getByTestId('rule-row').filter({ hasText: `Rest of world ${tag}` })).toBeVisible();

  // Simulator: a Brazilian startup falls through to the catch-all rule.
  await page.getByRole('button', { name: 'Brazil startup' }).click();
  await page.getByRole('button', { name: 'Simulate' }).click();
  const result = page.getByTestId('simulation-result');
  await expect(result).toContainText(`Rest of world ${tag} →`);
  await expect(result).toContainText('Round robin');

  await page.getByRole('button', { name: `Edit Rest of world ${tag}` }).click();
  await page.getByLabel('Name').fill('Rest of world');
  await page.getByRole('button', { name: 'Save rule' }).click();
  await expect(page.getByTestId('rule-row').filter({ hasText: /^.*Rest of world(?! \w)/ }).first()).toBeVisible();
});
