import { expect, test, type Page } from '@playwright/test';

/**
 * Follow-up loop against a running, seeded stack with the mock messaging provider:
 * a consenting lead gets a text within seconds → replies asking for a call → gets the
 * booking link → books a slot on the public page → the lead shows the meeting.
 */
const ADMIN = { email: 'admin@leadflow.dev', password: 'Demo1234!' };

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/leads/);
}

test('text within seconds → reply → booking link → book → meeting on the lead', async ({
  page,
  request,
}) => {
  await login(page);
  // Quiet hours would defer the first text outside 08:00–20:00 in the lead's time zone; open the window for the test.
  const api = page.request;
  const headers = { 'X-Requested-With': 'fetch' };
  const settings = (await (await api.get('/api/v1/followup/settings')).json()) as Record<
    string,
    unknown
  >;
  const { enabled, sendFrom, sendUntil, autoReplyBooking, companyName } = settings;
  expect(
    (
      await api.patch('/api/v1/followup/settings', {
        headers,
        data: {
          enabled: true,
          sendFrom: '00:00',
          sendUntil: '23:59',
          autoReplyBooking: true,
          companyName,
        },
      })
    ).ok(),
  ).toBe(true);
  try {
    const tag = Date.now().toString(36);
    const posted = await request.post('/api/v1/intake/form/demo-request', {
      data: {
        email: `fu.${tag}@northwindsoftware.io`,
        first_name: 'Nina',
        last_name: `Follow ${tag}`,
        phone: '+1 415 555 0142',
        messaging_consent: 'on',
        message: 'We need a demo for 40 reps',
      },
    });
    expect(posted.status()).toBe(202);

    const row = page.getByTestId('lead-row').filter({ hasText: `Nina Follow ${tag}` });
    await expect(row).toBeVisible({ timeout: 5_000 });
    await row.getByRole('link', { name: `Nina Follow ${tag}` }).click();

    const conv = page.getByTestId('conversation');
    await expect(conv.getByTestId('message').first()).toContainText('Nina', { timeout: 15_000 });
    await expect(conv.getByTestId('enrollment')).toContainText('Following up');

    await conv
      .getByLabel('Simulated lead reply')
      .fill('Sounds good, can we talk Thursday afternoon?');
    await conv.getByRole('button', { name: 'Simulate reply' }).click();
    await expect(conv.getByTestId('enrollment')).toContainText('Replied');
    await expect(conv.getByText('Wants a call')).toBeVisible({ timeout: 15_000 });
    await expect(conv.locator('[data-direction="OUTBOUND"]').last()).toContainText('/book/', {
      timeout: 15_000,
    });

    const link = (await conv.getByTestId('enrollment').locator('code').textContent())!;
    const booking = await page.context().newPage();
    await booking.goto(new URL(link).pathname);
    await expect(booking.getByRole('heading', { name: 'Hi Nina, pick a time' })).toBeVisible();
    await booking.getByRole('button', { pressed: false }).first().click();
    await booking.getByRole('button', { name: 'Book call' }).click();
    await expect(booking.getByTestId('booked')).toContainText("You're booked!");
    await booking.close();

    await page.reload();
    await expect(page.getByTestId('meeting')).toContainText('Call with');
    await expect(page.getByTestId('enrollment')).toContainText('Call booked');
  } finally {
    await api.patch('/api/v1/followup/settings', {
      headers,
      data: { enabled, sendFrom, sendUntil, autoReplyBooking, companyName },
    });
  }
});

test('follow-up settings list the seeded sequences', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Follow-up' }).click();
  await expect(page.getByTestId('sequence-row').filter({ hasText: 'Speed to lead' })).toContainText(
    'enrolled',
  );
  await page.getByRole('button', { name: 'Edit Speed to lead' }).click();
  await expect(page.getByTestId('step-editor')).toHaveCount(3);
});
