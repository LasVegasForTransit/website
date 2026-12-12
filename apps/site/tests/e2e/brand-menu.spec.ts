import { expect, test } from '../../scripts/deploy/access-browser';

test.describe('logo brand menu', () => {
  test('right-clicking the logo opens the brand menu and Escape closes it', async ({ page }) => {
    await page.goto('/about/');
    const logo = page.locator('[data-brand-logo]');
    const menu = page.getByRole('menu', { name: 'Logo and brand' });

    await expect(menu).toBeHidden();
    await logo.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Copy logo as SVG' })).toBeFocused();
    await expect(page.getByRole('menuitem', { name: 'Download logo (SVG)' })).toHaveAttribute(
      'href',
      '/brand/lvbt-wordmark.svg',
    );

    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('menuitem', { name: 'Brand guide' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(logo).toBeFocused();
  });
});
