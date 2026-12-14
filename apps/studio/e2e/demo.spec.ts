import { expect, test } from '@playwright/test';

test(
  'visitors can use studies, worksheets and dice without API requests',
  {
    annotation: [
      { type: 'flow', description: 'analysis.deterministic-studies' },
      { type: 'category', description: 'functionality' },
    ],
  },
  async ({ page }) => {
    const requests: string[] = [];
    await page.route('**/api/**', (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    await page.goto('/en');
    await page.getByRole('link', { name: /Try the demo/ }).click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const preview = page.locator('canvas:visible');
    await expect(preview).toHaveAttribute('aria-label', 'Murano canal · Perspective');
    const pixels = () =>
      preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL().slice(-800));
    const before = await pixels();
    await page.getByRole('slider', { name: /opacity/ }).press('Home');
    await expect.poll(pixels).not.toBe(before);
    for (const name of ['Grayscale', 'Value map', 'Value shapes', 'Outline']) {
      await button(name).click();
      await expect(preview).toHaveAttribute('aria-label', 'Murano canal · ' + name);
    }
    await page.getByRole('slider', { name: /Shadow gamma/ }).press('End');
    await expect(button('Download PNG')).toBeEnabled();
    await button('Studio portrait').click();
    await expect(preview).toHaveAttribute('aria-label', 'Studio portrait · Head construction');
    await expect(page.locator('#example-plan')).toContainText('180 minutes');
    await expect(page.locator('#example-plan ol li')).toHaveCount(5);
    const download = page.waitForEvent('download');
    await button('Download PNG').click();
    expect((await download).suggestedFilename()).toBe('portrait-head_construction.png');
    await button('Murano canal').click();
    await expect(page.getByRole('slider', { name: /Shadow gamma/ })).toHaveValue('100');
    await button('Reset study').click();
    await expect.poll(pixels).toBe(before);
    await page.getByRole('link', { name: 'View full study plan' }).click();
    await expect(page.locator('#example-plan')).toContainText('90 minutes');
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByText('Check your own work')).toBeVisible();
    await expect(preview).toHaveCount(0);
    await page.emulateMedia({ media: 'screen' });
    await button('Worksheets').click();
    await expect(button('Create worksheet')).toHaveCount(0);
    for (const format of ['steps', 'linework', 'calendar', 'sketches']) {
      await page.getByLabel('Worksheet type').selectOption(format);
      await expect(page.getByText('Sample worksheet').first()).toBeVisible();
    }
    const sheet = page.waitForEvent('download');
    await button('Download SVG').click();
    expect((await sheet).suggestedFilename()).toBe('art-loupe-sketches.svg');
    await button('Drawing dice').click();
    await expect(button('Generate with AI')).toHaveCount(0);
    await button('Roll dice').click();
    await expect(button('Customize')).toBeEnabled();
    await button('Customize').click();
    await page.getByLabel('Set name').fill('Demo practice');
    await button('Save set').click();
    await expect(page.getByRole('combobox', { name: /Saved sets/ })).toHaveValue('Demo practice');
    await expect(page.getByRole('link', { name: 'Log in to access all features' })).toHaveAttribute(
      'href',
      /\/en\/?$/,
    );
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/es/demo');
    await expect(preview).toHaveAttribute('aria-label', /Canal de Murano/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    expect(requests).toEqual([]);
  },
);
