import { expect, test } from '@playwright/test';

test('AIRSTRINGS fullscreen camera gate renders cleanly', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('AIRSTRINGS — Camera Required')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Allow Camera & Start' })).toBeVisible();
});
