import { expect, test } from '@playwright/test';

test(
  'prints the full destination of each resource without the Studio controls',
  {
    annotation: [
      { type: 'flow', description: 'platform.shell' },
      { type: 'category', description: 'functionality' },
    ],
  },
  async ({ page }) => {
    await page.goto('/en');
    await page.getByLabel('Artist ID').fill('demo@demo.artloupestudio.com');
    await page.getByLabel('Password', { exact: true }).fill('demo-pass');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('link', { name: 'Resources', exact: true }).click();
    const print = page.getByRole('button', { name: 'Print / Save as PDF' });
    await page.evaluate(() => {
      window.print = () => {
        document.body.dataset.printRequested = 'true';
      };
    });
    await print.click();
    await expect(page.locator('body')).toHaveAttribute('data-print-requested', 'true');
    const links = page.locator('main section a');
    await expect(links).toHaveCount(18);
    await expect(links.first().getByText(/^https:/)).toBeHidden();
    await page.setViewportSize({ width: 650, height: 900 });
    await page.emulateMedia({ media: 'print' });
    await expect(print).toBeHidden();
    await expect(page.locator('main > nav')).toBeHidden();
    for (const link of await links.all()) {
      const url = link.getByText(/^https:/);
      await expect(url).toBeVisible();
      await expect(url).toHaveText((await link.getAttribute('href'))!);
      expect(await url.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
  },
);
