/**
 * Regression (playtest): continuing a save reset money to the new-game 100 and every other
 * store-synced field to its default. loadGame writes into gameState only, and the store
 * subscriber copied the store's stale defaults back over the loaded values. Continuing must
 * keep the saved money and reputation.
 */
import { test, expect } from '@playwright/test';

test('continuing a save keeps money and reputation', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => {
        window.game.gameState.money = 5000;
        window.game.gameState.reputation = 40;
        window.game.saveManager.saveGame(window.game.gameState, 0);
    });

    await page.reload();
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => window.game.continueGame(0));

    const after = await page.evaluate(() => ({
        money: window.game.gameState.money,
        reputation: window.game.gameState.reputation
    }));
    expect(after).toEqual({ money: 5000, reputation: 40 });
});
