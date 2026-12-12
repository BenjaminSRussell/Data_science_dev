/**
 * Regression (playtest): the bank amount fields read their value with parseInt, so
 * typing "1e3" deposited $1 and "12.9" deposited $12 with no message. Amounts must be
 * whole numbers: "1e3" is $1,000, and a fraction is rejected as an invalid amount.
 */
import { test, expect } from '@playwright/test';

test('bank deposit reads scientific notation and rejects fractions', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    // Skip the intro the way the playthrough spec does; it covers the header until skipped.
    const skip = page.locator('#btn-skip-video');
    if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await skip.click();
    }
    await page.locator('#intro-screen').waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => {});
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => {
        document.getElementById('diagnostic-panel')?.remove();
        document.getElementById('js-status-indicator')?.remove();
        window.game.gameState.money = 5000;
        window.game.uiUpdater.updateAllUI();
    });

    await page.locator('#btn-nav-bank').click();
    await expect(page.locator('#screen-bank')).toBeVisible({ timeout: 5_000 });

    await page.fill('#bank-deposit-input', '1e3');
    await page.locator('#btn-bank-deposit').click();
    await expect(page.locator('#bank-savings-balance')).toHaveText('$1,000');

    await page.fill('#bank-deposit-input', '12.9');
    await page.locator('#btn-bank-deposit').click();
    await expect(page.locator('#bank-savings-balance')).toHaveText('$1,000');
    expect(await page.evaluate(() => window.game.gameState.money)).toBe(4000);
});
