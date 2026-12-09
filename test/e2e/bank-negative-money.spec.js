/**
 * Regression (playtest): the bank screen wrote net worth and credit room with a
 * bare dollar-sign template over toLocaleString, so debt showed as "$-641". The top bar
 * and the rest of the game write "-$641". Negative money must read the same everywhere.
 */
import { test, expect } from '@playwright/test';

test('bank net worth shows debt as -$641, matching the top bar', async ({ page }) => {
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
        window.game.gameState.money = -641;
        window.game.uiUpdater.updateAllUI();
    });

    await page.locator('#btn-nav-bank').click();
    await expect(page.locator('#screen-bank')).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('#bank-net-worth')).toHaveText('-$641');
    await expect(page.locator('#money-value')).toHaveText('-$641');
});
